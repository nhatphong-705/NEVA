const { WebSocket } = require("ws");
const { perpIds } = require("./market");
const intervals = ["1m", "30m", "2h", "1d", "1d"];
function bar(x) {
  return {
    t: new Date(x.t).toISOString(),
    o: +x.o,
    h: +x.h,
    l: +x.l,
    c: +x.c,
    v: +x.v,
  };
}
async function candles(id, r) {
  if (!perpIds.includes(id) || !intervals[r])
    throw Error("Unsupported contract");
  const endTime = Date.now();
  const response = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      type: "candleSnapshot",
      req: {
        coin: "xyz:" + id,
        interval: intervals[r],
        endTime,
        startTime: endTime - [1, 7, 31, 93, 366][r] * 86400000,
      },
    }),
  });
  if (!response.ok) throw Error("XYZ candles " + response.status);
  const data = (await response.json()).map(bar);
  if (!data.length) throw Error("Empty candles");
  return data;
}
function ingestPerp(quotes, { channel, data }, now = Date.now()) {
  const coin = data?.coin || data?.s;
  if (typeof coin !== "string" || !coin.startsWith("xyz:")) return;
  const id = coin.slice(4);
  if (!perpIds.includes(id)) return;
  const q = (quotes[id] ??= { perp: true });
  if (channel === "activeAssetCtx") {
    const c = data.ctx;
    if (!(c.markPx > 0 && c.prevDayPx > 0 && c.oraclePx > 0)) return;
    Object.assign(q, {
      p: +c.markPx,
      prev: +c.prevDayPx,
      change: (c.markPx / c.prevDayPx - 1) * 100,
      funding: +c.funding,
      oracle: +c.oraclePx,
      oi: +c.openInterest,
      time: new Date(now).toISOString(),
    });
  } else if (channel === "l2Book" && !(Date.parse(q.quoteTime) > data.time)) {
    const [bid, ask] = data.levels.map((row) => Number(row[0]?.px) || 0);
    Object.assign(q, {
      bid,
      ask,
      book: data.levels.map((side) =>
        side
          .slice(0, 6)
          .map(({ px, sz }) => ({ price: +px, size: +sz }))
          .filter((level) => level.price > 0 && level.size > 0),
      ),
      quoteTime: new Date(data.time).toISOString(),
    });
  } else if (
    channel === "candle" &&
    data.i === "1m" &&
    !(Date.parse(q.candle?.t) > data.t)
  ) {
    q.candle = bar(data);
  }
}
function startPerps() {
  let quotes = {},
    ws,
    retry,
    stopped = false,
    last = 0,
    delay = 1000;
  function connect() {
    last = Date.now();
    ws = new WebSocket("wss://api.hyperliquid.xyz/ws", {
      handshakeTimeout: 10000,
    });
    ws.on("open", () => {
      for (const id of perpIds)
        for (const type of ["activeAssetCtx", "l2Book", "candle"]) {
          ws.send(
            JSON.stringify({
              method: "subscribe",
              subscription: {
                type,
                coin: "xyz:" + id,
                ...(type === "candle" ? { interval: "1m" } : {}),
              },
            }),
          );
        }
    });
    ws.on("message", (buf) => {
      try {
        const packet = JSON.parse(buf.toString());
        if (packet.channel === "error")
          return console.warn("XYZ subscription rejected");
        ingestPerp(quotes, packet);
        last = Date.now();
        delay = 1000;
      } catch {
        ws.terminate();
      }
    });
    ws.on("error", () => ws.terminate());
    ws.on("close", () => {
      quotes = {};
      if (!stopped) {
        retry = setTimeout(connect, delay);
        delay = Math.min(30000, delay * 2);
      }
    });
  }
  connect();
  const timer = setInterval(() => {
    if (Date.now() - last > 15000) ws.terminate();
  }, 5000);
  return {
    current: () => quotes,
    close() {
      stopped = true;
      clearInterval(timer);
      clearTimeout(retry);
      ws.terminate();
    },
  };
}
module.exports = { startPerps, candles, ingestPerp };
