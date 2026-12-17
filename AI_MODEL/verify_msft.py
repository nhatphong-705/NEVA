"""Compare the observed (not injected) test session with fresh model output."""
import csv
import json
from pathlib import Path

root = Path(__file__).resolve().parent
base = root / "research/msft_month_baseline"
out = base / "scored_sessions/MSFT/2020-12-31"


def read(path):
    with path.open(encoding="utf-8-sig", newline="") as handle:
        return [r for r in csv.DictReader(handle)
                if r["symbol"] == "MSFT" and r["day"] == "2020-12-31"]


actual = read(out / "intraday.csv")
reference = read(base / "global8/test_intraday.csv")
session, = read(base / "global8/test_sessions.csv")
summary = json.loads((out / "summary.json").read_text())
assert len(actual) == len(reference) == int(session["n_minutes"]) == 390
for i, (a,b) in enumerate(zip(actual,reference),1):
    assert int(a["elapsed_minutes"]) == int(b["elapsed_minutes"]) == i
    assert a["window_end_ny"] == b["window_end_ny"]
    assert a["alert"] == b["observed_alert"] == str(float(a["energy"]) > float(a["threshold"]))
errors = {k:max(abs(float(a[k])-float(b[t])) for a,b in zip(actual,reference))
          for k,t in (("energy","observed_energy"),("threshold","threshold"))}
assert max(errors.values()) < 1e-6
for k,t in (("close_energy","observed_energy"),("close_threshold","threshold"),("close_margin","observed_margin")):
    assert abs(summary[k]-float(session[t])) < 1e-6
assert summary["alert_minutes"] == int(session["observed_alert_minutes"])
assert summary["first_alert_end_ny"] == session["first_observed_alert_end_ny"]
assert str(summary["close_alert"]) == session["observed_alert"]
result = dict(summary, matching_minutes=390, max_absolute_error=errors,
              alerts=[r for r in actual if r["alert"]=="True"])
text = json.dumps(result,indent=2)
(root / "msft-verification.json").write_text(text+"\n",encoding="utf8")
print(text)
