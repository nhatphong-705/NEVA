const test = require("node:test");
const assert = require("node:assert/strict");
const { ingestPerp } = require("../server/market/perpetual");
const { activeUniverse } = require("../server/market/perpetual");
test("XYZ aligns contexts with active contracts by universe index", () => {
  const active = activeUniverse([
    {
      universe: [
        { name: "xyz:OLD", isDelisted: true },
        { name: "xyz:XYZ100" },
        { name: "other:XYZ100" },
      ],
    },
    [{ markPx: "1" }, { markPx: "2" }, { markPx: "3" }],
  ]);
  assert.deepEqual([...active], [["XYZ100", { markPx: "2" }]]);
  assert.throws(() =>
    activeUniverse([{ universe: [{ name: "xyz:MSFT" }] }, []]),
  );
});
const {
  freshPerp,
  execution,
  trade,
  liquidation,
  settle,
} = require("../shared/trading");
const { perpBars } = require("../shared/candles");
const initial = { cash: 100000, positions: {}, history: [] };
function quote(p, now) {
  const quotes = {};
  ingestPerp(
    quotes,
    {
      channel: "activeAssetCtx",
      data: {
        coin: "xyz:META",
        ctx: {
          markPx: p,
          oraclePx: p,
          prevDayPx: 99,
          openInterest: 123,
          funding: "0.001",
        },
      },
    },
    now,
  );
  ingestPerp(quotes, {
    channel: "l2Book",
    data: {
      coin: "xyz:META",
      time: now,
      levels: [[{ px: p - 0.1, sz: "15.2" }], [{ px: p + 0.1, sz: "8" }]],
    },
  });
  return quotes;
}
test("Mark, ask and bid are distinct and old books expire", () => {
  const q = quote(100, 10000).META;
  assert.deepEqual(q.book, [
    [{ price: 99.9, size: 15.2 }],
    [{ price: 100.1, size: 8 }],
  ]);
  assert.equal(q.p, 100);
  assert.equal(execution(q, 1), 100.1);
  assert.equal(execution(q, -1), 99.9);
  assert.ok(freshPerp(q, 10001));
  assert.ok(!freshPerp(q, 25000));
});
for (const sign of [1, -1])
  test("isolated funding and liquidation " + sign, () => {
    const open = trade(initial, "META", sign, 10, 100, 0, 10, true);
    const pos = open.positions.META;
    assert.ok(
      Math.abs(liquidation(pos) - (sign > 0 ? 90.45226 : 109.45274)) < 0.001,
    );
    const now = (pos.fundingHour + 1) * 3600000;
    const charged = settle(open, quote(100, now), now);
    assert.equal(charged.cash, initial.cash - sign);
    assert.equal(settle(charged, quote(100, now), now), charged);
    const gap = quote(100 - 20 * sign, now);
    assert.equal(settle(charged, gap, now + 30000), charged);
    const closed = settle(charged, gap, now);
    assert.equal(closed.history[0].kind, "Thanh lý");
    assert.equal(closed.cash, charged.cash - 100);
    assert.equal(closed.positions.META.size, 0);
    const legacy = trade(initial, "META", sign, 10, 100, 0, 10);
    assert.equal(settle(legacy, gap, now), legacy);
  });
test("perpetual candles keep overnight history and don't duplicate volume", () => {
  const last = {
    t: "2026-12-16T04:59:00.000Z",
    o: 12,
    h: 13,
    l: 10,
    c: 11,
    v: 5,
  };
  const next = { ...last, t: "2026-12-16T05:00:00.000Z", v: 20 };
  const bars = perpBars([last], 0, next);
  assert.deepEqual(perpBars(bars, 0, next), [last, next]);
});
