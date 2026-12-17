"""Score a prepared session on CPU and return the original scorer's values."""
import contextlib
import csv
import io
import json
from pathlib import Path
import runpy
import sys
import tempfile

folder = Path(__file__).resolve().parent / "research/msft_month_baseline"
symbol, day = sys.argv[1:3]
if len(sys.argv)==3 and (symbol, day) != ("MSFT", "2020-12-31"):
    raise ValueError("Unsupported session")
sys.path.insert(0, str(folder))
with tempfile.TemporaryDirectory() as tmp:
    sys.argv = ["score_session.py", "--symbol", symbol, "--date", day,
                "--features", sys.argv[3] if len(sys.argv)==4 else str(folder / "global8" / symbol / "sessions" / (day + ".npz")),
                "--out", tmp]
    with contextlib.redirect_stdout(io.StringIO()):
        runpy.run_path(str(folder / "score_session.py"), run_name="__main__")
    path = Path(tmp) / symbol / day
    summary = json.loads((path / "summary.json").read_text())
    with (path / "intraday.csv").open(newline="") as f:
        points = [dict(time=r["window_end_ny"][11:16], energy=float(r["energy"]),
                       threshold=float(r["threshold"]), margin=float(r["margin"]),
                       alert=r["alert"] == "True") for r in csv.DictReader(f)]
    if len(points) != summary["minutes"] or sum(p["alert"] for p in points) != summary["alert_minutes"]:
        raise ValueError("Inconsistent session")
    print(json.dumps(dict(model="DHGNN + EBM Global8", timezone="America/New_York",
                          summary=summary, points=points), allow_nan=False, separators=(",",":")))
