import json
import os
import sys
import tempfile
import unittest
from argparse import Namespace
from copy import deepcopy
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parents[1] / "scripts"))
import backfill_race_carte_history as history
import enrich_race_carte_data as carte
import sync_official_data as sync
from test_result_validation import ALL_PAYOUTS, result_html


def make_race(number=1, result=None, minutes_ago=30):
    now = datetime.now(sync.JST)
    return {
        "number": number,
        "closeTime": (now - timedelta(minutes=minutes_ago)).isoformat(),
        "result": deepcopy(result),
    }


def payload(*races):
    return {
        "date": datetime.now(sync.JST).date().isoformat(),
        "generatedAt": "old",
        "venues": [{"code": "10", "name": "三国", "active": True, "races": list(races)}],
        "quality": {"stats": {}},
    }


class HistorySettlementFallbackTests(unittest.TestCase):
    def setUp(self):
        self.day = datetime.now(sync.JST).date()

    def valid_result(self):
        return sync.parse_official_result_html(result_html(ALL_PAYOUTS), self.day)

    def test_same_page_recovers_complete_result_and_kimarite(self):
        race = make_race(result={"_raceCartePendingKimarite": True})
        html = result_html(ALL_PAYOUTS, extra_text="決まり手 まくり")
        with patch.object(carte, "fetch_html", return_value=html) as fetch:
            self.assertTrue(carte.enrich_result(race, str(self.day), "10", recover_settlement=True))
        fetch.assert_called_once()
        self.assertTrue(race["result"]["settleable"])
        self.assertEqual(race["result"]["kimarite"], "まくり")
        self.assertEqual(race["result"]["sanrensho"][0]["combination"], "1-3-2")
        self.assertNotIn("_raceCartePendingKimarite", race["result"])

    def test_incomplete_payouts_never_settle(self):
        race = make_race(result={"_raceCartePendingKimarite": True})
        with patch.object(carte, "fetch_html", return_value=result_html(ALL_PAYOUTS[:-1], extra_text="決まり手 まくり")):
            carte.enrich_result(race, str(self.day), "10", recover_settlement=True)
        self.assertNotEqual(race["result"].get("settleable"), True)
        self.assertEqual(race["result"]["kimarite"], "まくり")

    def test_existing_settlement_is_not_replaced(self):
        result = self.valid_result()
        race = make_race(result=result)
        with patch.object(carte, "fetch_html", return_value="決まり手 まくり"):
            carte.enrich_result(race, str(self.day), "10", recover_settlement=True)
        self.assertEqual(race["result"]["payouts"], result["payouts"])
        self.assertEqual(race["result"]["kimarite"], "まくり")

    def test_older_kimarite_only_recovers_but_recent_and_settled_do_not_fetch(self):
        data = payload(make_race(1, {"kimarite": "まくり"}), make_race(2, None, minutes_ago=4), make_race(3, self.valid_result()))
        with patch.object(sync, "fetch_official_result_page", return_value=(self.valid_result(), "https://official.test")) as fetch, patch.object(sync.time, "sleep"):
            self.assertEqual(history.recover_delayed_results(data, self.day, 96), 1)
        fetch.assert_called_once_with(self.day, "10", 1)
        old, recent, settled = data["venues"][0]["races"]
        self.assertTrue(old["result"]["settleable"])
        self.assertEqual(old["result"]["kimarite"], "まくり")
        self.assertIsNone(recent["result"])
        self.assertTrue(settled["result"]["settleable"])

    def test_no_result_recovery_does_not_change_payload(self):
        data = payload(make_race(result={"kimarite": "まくり"}))
        before = deepcopy(data)
        with patch.object(sync, "fetch_official_result_page", return_value=(None, "https://official.test")), patch.object(sync.time, "sleep"):
            self.assertEqual(history.recover_delayed_results(data, self.day, 96), 0)
        self.assertEqual(data, before)

    def test_archive_does_not_count_kimarite_only(self):
        data = payload(make_race(1, {"kimarite": "まくり"}), make_race(2, self.valid_result()))
        archive = sync.build_result_archive(data)
        self.assertEqual(archive["stats"]["races"], 1)
        self.assertEqual(archive["venues"][0]["races"][0]["number"], 2)

    def test_main_recovers_and_publishes_dated_today_and_archive(self):
        data = payload(make_race(1, {"kimarite": "まくり"}))
        args = Namespace(date="", hours=12, max_races=192, workers=1, venue="", race=0)
        original = Path.cwd()
        try:
            with tempfile.TemporaryDirectory() as temp:
                os.chdir(temp)
                Path("data").mkdir()
                Path("data/today.json").write_text(json.dumps(data), encoding="utf-8")
                with patch.object(history, "parse_args", return_value=args), patch.object(history, "ensure_daily_program", return_value=True), patch.object(history, "prepare_next_program"), patch.object(sync, "fetch_official_result_page", return_value=(self.valid_result(), "https://official.test")), patch.object(sync.time, "sleep"):
                    self.assertEqual(history.main(), 0)
                today = json.loads(Path("data/today.json").read_text())
                dated = json.loads(Path(f"data/{self.day}.json").read_text())
                archive = json.loads(Path(f"data/results/{self.day}.json").read_text())
                self.assertEqual(today, dated)
                self.assertNotEqual(today["generatedAt"], "old")
                self.assertEqual(today["quality"]["stats"]["completedResultRaces"], 1)
                self.assertEqual(archive["stats"]["races"], 1)
        finally:
            os.chdir(original)


if __name__ == "__main__":
    unittest.main()
