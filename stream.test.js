const test = require("node:test");
const assert = require("node:assert/strict");
const { ingest } = require("./stream");
const { updateBars } = require("./candles");
test("1s trade batches preserve OHLCV, reject older trades, roll minutes", () => {
  const state = { quotes: { MSFT: { prev: 100 } }, ticks: {} };
  for (const [p, t] of [
    [101, "01"],
    [109, "02"],
    [99, "03"],
    [103, "04"],
    [150, "01"],
    [105, "05"],
  ])
    ingest(state, {
      T: "t",
      S: "MSFT",
      s: 10,
      p,
      t: "2026-10-01T14:30:05." + t + "Z",
    });
  const q = state.quotes.MSFT;
  assert.equal(q.p, 105);
  const bars = updateBars([], 0, state.ticks.MSFT, q);
  assert.deepEqual(bars, [
    { t: "2026-10-01T14:30:00.000Z", o: 101, h: 109, l: 99, c: 105, v: 50 },
  ]);
  assert.equal(updateBars(bars, 0, null, q), bars);
  const next = {
    t: "2026-10-01T14:31:00Z",
    o: 107,
    h: 107,
    l: 107,
    c: 107,
    v: 5,
  };
  assert.equal(updateBars(bars, 0, [next]).length, 2);
  assert.equal(updateBars(bars, 1, [next])[0].v, 55);
  assert.equal(updateBars([], 4, [next, next]).length, 1);
});
test("bid and ask do not move the trade price", () => {
  const s = { quotes: { MSFT: { p: 100 } }, ticks: {} };
  ingest(s, {
    T: "q",
    S: "MSFT",
    t: new Date().toISOString(),
    bp: 99,
    ap: 101,
  });
  assert.equal(s.quotes.MSFT.p, 100);
  assert.equal(s.quotes.MSFT.bid, 99);
  assert.equal(s.quotes.MSFT.ask, 101);
});
