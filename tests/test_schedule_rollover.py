import json
import sys
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

from scripts import sync_official_data as sync


def program(day):
    venues = [
        {"code": code, "name": name, "active": code == "01", "races": []}
        for code, name in sync.VENUES
    ]
    for number in range(1, 13):
        venues[0]["races"].append({
            "number": number,
            "closeTime": f"{day}T11:{number:02}:00+09:00",
            "entries": [
                {"boatNumber": boat, "racerNumber": 4000 + boat, "name": f"選手{boat}"}
                for boat in range(1, 7)
            ],
        })
    return {"date": str(day), "source": {"type": "official-lzh"}, "venues": venues}


class ScheduleRolloverTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.output = self.root / "today.json"
        self.cache = self.root / "cache"
        self.evening = datetime(2026, 12, 31, 21, tzinfo=sync.JST)
        self.tomorrow = self.evening.date() + timedelta(days=1)
        self.dated = self.root / f"{self.tomorrow}.json"
        self.original = json.dumps(program(self.evening.date()))
        self.output.write_text(self.original)

    def test_evening_staging_then_midnight_promotion_without_network(self):
        with patch.object(sync, "datetime", wraps=datetime) as clock:
            clock.now.return_value = self.evening
            with patch.object(sync, "build_payload", return_value=program(self.tomorrow)) as download, \
                 patch.object(sync, "listed_program_venues", return_value={"01"}) as venues:
                sync.prepare_next_program(self.output, self.cache, self.evening)
                saved = self.dated.read_text()
                self.assertEqual(self.original, self.output.read_text())
                sync.prepare_next_program(self.output, self.cache, self.evening)
                clock.now.return_value = self.evening + timedelta(hours=4)
                self.assertTrue(sync.ensure_daily_program(self.output, self.tomorrow, self.cache))
                self.assertEqual(saved, self.output.read_text())
                download.assert_called_once()
                venues.assert_called_once_with(self.tomorrow)

    def test_incomplete_advance_program_is_retried(self):
        with patch.object(sync, "datetime", wraps=datetime) as clock, \
             patch.object(sync, "build_payload", return_value=program(self.tomorrow)), \
             patch.object(sync, "listed_program_venues", side_effect=[{"01", "02"}, {"01"}]):
            clock.now.return_value = self.evening
            sync.prepare_next_program(self.output, self.cache, self.evening)
            self.assertFalse(self.dated.exists())
            sync.prepare_next_program(self.output, self.cache, self.evening)
            self.assertTrue(self.dated.exists())
            self.assertEqual(self.original, self.output.read_text())

    def test_fast_run_bootstraps_even_with_no_confirmed_results(self):
        with patch.object(sync, "datetime", wraps=datetime) as clock, \
             patch.object(sync, "build_payload", return_value=program(self.tomorrow)) as download, \
             patch.object(sync, "refresh_official_results", return_value={
                 "fetchedRaces": 0, "candidateRaces": 0, "requests": 0, "pendingRaces": 0, "errors": [],
             }), patch.object(sys, "argv", ["sync", "--fast-results-only", "--output", str(self.output)]):
            clock.now.return_value = self.evening + timedelta(hours=4)
            sync.main()
            self.assertEqual(self.dated.read_text(), self.output.read_text())
            self.assertEqual(str(self.tomorrow), json.loads(self.output.read_text())["date"])
            download.assert_called_once()

    def test_invalid_dated_copy_and_unpublished_source_keep_previous_day(self):
        broken = program(self.tomorrow)
        broken["venues"][0]["races"][0]["entries"].pop()
        self.dated.write_text(json.dumps(broken))
        with patch.object(sync, "datetime", wraps=datetime) as clock, \
             patch.object(sync, "build_payload", side_effect=RuntimeError("unpublished")):
            clock.now.return_value = self.evening + timedelta(hours=4)
            self.assertFalse(sync.ensure_daily_program(self.output, self.tomorrow, self.cache))
            self.assertEqual(self.original, self.output.read_text())

    def test_rebuilding_missing_dated_copy_preserves_settled_fields(self):
        enriched = program(self.tomorrow)
        enriched["venues"][0]["races"][0]["result"] = {"finish": [{"boatNumber": 3, "position": 1}]}
        self.output.write_text(json.dumps(enriched))
        with patch.object(sync, "datetime", wraps=datetime) as clock, patch.object(sync, "build_payload") as download:
            clock.now.return_value = self.evening + timedelta(hours=4)
            self.assertTrue(sync.ensure_daily_program(self.output, self.tomorrow, self.cache))
            self.assertEqual(self.output.read_bytes(), self.dated.read_bytes())
            download.assert_not_called()
