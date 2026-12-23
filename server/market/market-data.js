const { candles } = require("./perpetual");
const { stocks } = require("../../shared/instruments");
const symbols = stocks.map((s) => s.id);

const cache = new Map();
async function get(key) {
  const saved = cache.get(key);
  if (saved && saved.until > Date.now()) return saved.value;
  if (cache.size >= 256) cache.delete(cache.keys().next().value);
  const value = load(key).catch((e) => {
    cache.delete(key);
    throw e;
  });
  cache.set(key, { until: Date.now() + 30000, value });
  return value;
}
async function load(key, requested = symbols) {
  if (key.startsWith("perp/")) {
    const [, id, r] = key.split("/");
    return candles(id, +r);
  }
  const [symbol, i] = key.split("/");
  const snap = key === "quotes";
  const start = new Date(
    Date.now() - [9, 12, 35, 100, 370][i || 0] * 86400000,
  ).toISOString();
  const url =
    "https://data.alpaca.markets/v2/stocks/" +
    (snap
      ? "snapshots?symbols=" + requested.join(",")
      : symbol +
        "/bars?timeframe=" +
        ["1Min", "30Min", "2Hour", "1Day", "1Day"][i] +
        "&sort=desc&limit=1000&adjustment=split&start=" +
        start) +
    "&feed=iex";
  const res = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    headers: {
      "APCA-API-KEY-ID": process.env.APCA_API_KEY_ID,
      "APCA-API-SECRET-KEY": process.env.APCA_API_SECRET_KEY,
    },
  });
  if (!res.ok) throw Error("Alpaca HTTP " + res.status);
  const json = await res.json();
  if (!snap) {
    let bars = json.bars.reverse();
    if (i === "0")
      bars = bars.filter(
        (b) => b.t.slice(0, 10) === bars.at(-1).t.slice(0, 10),
      );
    else
      bars = bars.filter(
        (b) =>
          Date.parse(b.t) >= Date.now() - [0, 7, 31, 93, 366][i] * 86400000,
      );
    if (!bars.length) throw Error("Insufficient bars");
    return bars;
  }
  const result = {};
  for (const id of requested) {
    const q = json[id],
      p = q?.latestTrade?.p,
      prev = q?.prevDailyBar?.c;
    if (p)
      result[id] = {
        p,
        prev,
        bid: q.latestQuote?.bp,
        ask: q.latestQuote?.ap,
        quoteTime: q.latestQuote?.t,
        change: prev > 0 ? (p / prev - 1) * 100 : null,
        time: q.latestTrade.t,
        session: q.dailyBar
          ? {
              o: q.dailyBar.o,
              h: q.dailyBar.h,
              l: q.dailyBar.l,
              v: q.dailyBar.v,
            }
          : null,
      };
  }
  return result;
}

module.exports = { get, load, symbols };
