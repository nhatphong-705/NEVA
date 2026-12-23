const test = require("node:test");
const assert = require("node:assert/strict");
const { trade } = require("../shared/trading");
const initial = { positions: {}, cash: 100000, history: [] };
test("reversing a winning position does not count profit twice", () => {
  const long = trade(initial, "A", 1, 100, 100, 0);
  assert.throws(() => trade(long, "A", -1, 3000, 200, 10000));
});
test("open, average, reduce, reverse, close", () => {
  let a = trade(initial, "A", 1, 10, 100, 0);
  a = trade(a, "A", 1, 10, 120, 100);
  assert.equal(a.positions.A.avg, 110);
  a = trade(a, "A", -1, 5, 125, 300);
  assert.equal(a.cash, 100075);
  a = trade(a, "A", -1, 20, 90, -300);
  assert.deepEqual(a.positions.A, { size: -5, avg: 90, margin: 450 });
  a = trade(a, "A", 1, 5, 80, 50);
  assert.equal(a.cash, 99825);
  assert.equal(a.positions.A.size, 0);
});
test("reject invalid and excessive quantities", () => {
  for (const q of [0, -2, 1.2, 5001, NaN])
    assert.throws(() => trade(initial, "A", 1, q, 100, 0));
});

test("custom leverage, mixed entries, partial close and reversal", () => {
  let a = trade(initial, "A", 1, 10, 100, 0, 2);
  assert.equal(a.positions.A.margin, 500);
  a = trade(a, "A", 1, 10, 120, 200, 10);
  assert.equal(a.positions.A.margin, 620);
  a = trade(a, "A", -1, 5, 120, 200, 20);
  assert.equal(a.positions.A.margin, 465);
  a = trade(a, "A", -1, 20, 105, -75, 3.5);
  assert.equal(a.positions.A.margin, 150);
  assert.equal(a.history[0].leverage, 3.5);
  assert.equal(trade(a, "A", 1, 5, 100, 25, 1).positions.A.margin, 0);
});
test("legacy margin, validation and buying power", () => {
  assert.equal(
    require("../shared/trading").positionMargin({ size: -5, avg: 100 }),
    100,
  );
  for (const n of [0, -1, NaN, Infinity, 0.5, "2"])
    assert.throws(() => trade(initial, "A", 1, 1, 100, 0, n));
  assert.throws(() => trade(initial, "A", 1, 2000, 100, 0, 1));
  assert.equal(
    trade(initial, "A", 1, 2000, 100, 0, 2).positions.A.margin,
    100000,
  );
});
