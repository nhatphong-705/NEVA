const test = require("node:test");
const assert = require("node:assert/strict");
const { dailyRealizedPnl } = require("../shared/trading");

test("daily realized P&L groups closes, skips funding and keeps the latest seven days", () => {
  const history = [];
  for (let i = 0; i < 8; i++) {
    history.push({
      time: new Date(2026, 11, 10 + i, 12).getTime(),
      realized: i + 1,
    });
  }
  const lastDay = history[7].time;
  history.push(
    { time: lastDay + 1000, realized: -3 },
    { time: lastDay + 2000, realized: 1000, kind: "Funding" },
    { time: lastDay + 3000, realized: 0 },
  );
  history.reverse();

  assert.deepEqual(
    dailyRealizedPnl(history),
    Array.from({ length: 7 }, (_, i) => ({
      date: `2026-12-${String(11 + i).padStart(2, "0")}`,
      realized: i === 6 ? 5 : i + 2,
    })),
  );
});
