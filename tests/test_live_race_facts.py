import json
import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch


SCRIPTS = Path(__file__).parents[1] / "scripts"
sys.path.insert(0, str(SCRIPTS))

import build_live_race_facts as live  # noqa: E402


class LiveRaceFactsTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime.fromisoformat("2026-09-29T17:05:00+09:00")

    def test_upcoming_race_is_in_live_window(self):
        race = {"closeTime": "2026-09-29T17:09:00+09:00"}
        self.assertTrue(live.in_live_window(race, self.now))

    def test_distant_race_is_not_in_live_window(self):
        race = {"closeTime": "2026-09-29T20:00:00+09:00"}
        self.assertFalse(live.in_live_window(race, self.now))

    def test_upcoming_race_priority_beats_recently_closed(self):
        upcoming = ("07", {"closeTime": "2026-09-29T17:09:00+09:00"})
        closed = ("15", {"closeTime": "2026-09-29T17:02:00+09:00"})
        targets = [closed, upcoming]
        targets.sort(key=lambda item: live.priority(item, self.now))
        self.assertEqual(targets[0], upcoming)


    def test_recently_closed_beats_distant_future(self):
        closed = ("07", {"closeTime": "2026-09-29T17:02:00+09:00"})
        distant = ("15", {"closeTime": "2026-09-29T18:25:00+09:00"})
        targets = [distant, closed]
        targets.sort(key=lambda item: live.priority(item, self.now))
        self.assertEqual(targets[0], closed)

    def test_stale_alias_uses_the_verified_dated_program(self):
        current = {"date": self.now.date().isoformat(), "venues": []}
        with tempfile.TemporaryDirectory() as directory, \
             patch.object(live, "OUTPUT", Path(directory) / "overlay.json"), \
             patch.object(live, "jst_now", return_value=self.now), \
             patch.object(live, "verified_program_text", side_effect=[None, json.dumps(current)]) as read:
            self.assertEqual(live.main(), 0)
            self.assertEqual(read.call_args.args, (live.DATASET.with_name("2026-09-29.json"), self.now.date()))
            self.assertEqual(json.loads(live.OUTPUT.read_text())["date"], current["date"])

    def test_missing_program_preserves_last_overlay(self):
        with tempfile.TemporaryDirectory() as directory, \
             patch.object(live, "OUTPUT", Path(directory) / "overlay.json"), \
             patch.object(live, "verified_program_text", return_value=None), patch.object(live, "build_overlay") as build:
            live.OUTPUT.write_text('{"races":[1]}')
            self.assertEqual(live.main(), 0)
            self.assertEqual(live.OUTPUT.read_text(), '{"races":[1]}')
            build.assert_not_called()


if __name__ == "__main__":
    unittest.main()
