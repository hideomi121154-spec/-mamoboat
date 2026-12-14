import json
import sys
from pathlib import Path
from copy import deepcopy
from datetime import date
from unittest.mock import patch
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "scripts"))
import sync_official_data as sync


def test_repair():
    full = json.loads((root / "dev/data/today.json").read_text(encoding="utf-8"))
    target = date.fromisoformat(full["date"])
    assert sync.complete_program(full, target)
    partial = deepcopy(full)
    active = [v for v in partial["venues"] if v["active"]]
    for v in active[-3:]:
        v.update(active=False, races=[], schedulePending=True)
    active[0]["retain"] = True
    with TemporaryDirectory() as tmp:
        out = Path(tmp) / "today.json"
        dated = out.with_name(f"{target}.json")
        for path in [out, dated]:
            path.write_text(json.dumps(partial))
        with patch.object(sync, "datetime", wraps=sync.datetime) as clock, patch.object(sync, "build_payload", return_value=full):
            clock.now.return_value = sync.datetime.fromisoformat(full["generatedAt"])
            assert sync.ensure_daily_program(out, target, Path(tmp))
        for path in [out, dated]:
            repaired = json.loads(path.read_text())
            assert sync.complete_program(repaired, target)
            assert not sync.pending_program_codes(repaired)
            assert any(v.get("retain") for v in repaired["venues"])


def test_names():
    links = sync.RacerLinks()
    links.feed('<a href="/owpc/pc/data/racersearch/profile?toban=3590">濱野谷　憲吾</a>')
    entries = [dict(name="濱野谷憲", racerNumber=3590), dict(name="別人太郎", racerNumber=3590)]
    sync.expand_names({"races": [{"entries": entries}]}, links.names)
    assert [e["name"] for e in entries] == ["濱野谷憲吾", "別人太郎"]


if __name__ == "__main__":
    test_repair()
    test_names()
    print("program repair OK")
