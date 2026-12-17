const http = require("node:http");
const path = require("node:path");
const accounts = require("./accounts").createAccounts(
  process.env.NEVA_DATABASE || path.join(__dirname, ".neva.sqlite"),
);
let stream;
const { stocks, perpIds } = require("./market");
const { startPerps, candles } = require("./perpetual");
const symbols = stocks.map((s) => s.id);
const cache = new Map();
async function get(key) {
  const saved = cache.get(key);
  if (saved && saved.until > Date.now()) return saved.value;
  const value = load(key).catch((e) => {
    cache.delete(key);
    throw e;
  });
  cache.set(key, { until: Date.now() + 30000, value });
  return value;
}
async function load(key) {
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
      ? "snapshots?symbols=" + symbols.join(",")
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
  for (const id of symbols) {
    const q = json[id],
      p = q?.latestTrade?.p,
      prev = q?.prevDailyBar?.c;
    if (p && prev)
      result[id] = {
        p,
        prev,
        bid: q.latestQuote?.bp,
        ask: q.latestQuote?.ap,
        quoteTime: q.latestQuote?.t,
        change: (p / prev - 1) * 100,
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
const localWeb = require.main === module && process.argv.includes("--web");
const server = http.createServer(async (req, res) => {
  if (localWeb && req.method === "GET") {
    const pathname = req.url.split("?")[0];
    const file = pathname === "/" ? "/index.html" : pathname;
    const types = {
      html: "text/html; charset=utf-8",
      js: "text/javascript",
      ttf: "font/ttf",
      png: "image/png",
      woff2: "font/woff2",
    };
    if (
      file === "/index.html" ||
      (/^\/(?:_expo\/static\/js\/web|assets)\/[a-zA-Z0-9_@./-]+\.(?:js|ttf|png|woff2)$/.test(
        file,
      ) &&
        !file.includes(".."))
    ) {
      res.setHeader("Content-Type", types[file.split(".").pop()]);
      require("node:fs")
        .createReadStream(path.join(__dirname, "dist", file))
        .on("error", () => res.writeHead(404).end())
        .pipe(res);
      return;
    }
  }
  const origin = req.headers.origin;
  if (
    origin &&
    !/^http:\/\/(localhost|127\.0\.0\.1):(8081|8082|8787)$/.test(origin) &&
    !(
      process.env.NEVA_LAN_IP &&
      [8081, 8082, 8787].some(
        (port) => origin === "http://" + process.env.NEVA_LAN_IP + ":" + port,
      )
    )
  )
    return res.writeHead(403).end();
  if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  const key = req.url.slice(1);
  const user = accounts.current(req.headers.authorization?.slice(7));
  if (!user && !["api/register", "api/login"].includes(key))
    return res
      .writeHead(401)
      .end(JSON.stringify({ message: "Vui lòng đăng nhập lại." }));
  if (key.startsWith("api/"))
    return accounts.handle(req, res, key, user, () => stream?.current());
  if (key.startsWith("risk/jobs/"))
    return require("./risk-jobs")(
      req,
      res,
      key,
      symbols.slice(0, 12),
      user,
      accounts,
    );
  if (req.method !== "GET") return res.writeHead(405).end("{}");
  if (key === "news" || /^news\/\d+$/.test(key)) {
    try {
      const news = require("./news-service");
      const data =
        key === "news"
          ? await news.latest()
          : await news.translation(key.slice(5));
      return res.end(JSON.stringify(data));
    } catch {
      return res.writeHead(503).end("{}");
    }
  }
  if (
    /^perp\/[A-Z]+\/[0-4]$/.test(key) &&
    perpIds.includes(key.split("/")[1])
  ) {
    try {
      return res.end(JSON.stringify(await get(key)));
    } catch {
      return res.writeHead(502).end("{}");
    }
  }
  if (
    key !== "quotes" &&
    !symbols.some((id) => new RegExp("^" + id + "/[0-4]$").test(key))
  ) {
    res.writeHead(404).end();
    return;
  }
  if (!process.env.APCA_API_KEY_ID || !process.env.APCA_API_SECRET_KEY) {
    res.writeHead(503).end("{}");
    return;
  }
  try {
    res.end(JSON.stringify(await get(key)));
  } catch (e) {
    console.warn(e.message);
    res.writeHead(502).end("{}");
  }
});
if (require.main === module) {
  const perps = startPerps();
  const settlement = setInterval(
    () => accounts.settlePerps(perps.current()),
    1000,
  );
  server.on("close", () => {
    clearInterval(settlement);
    perps.close();
  });
  stream = require("./stream").attachStream(
    server,
    load,
    undefined,
    (token) => !!accounts.current(token),
    perps,
  );
  if (localWeb && process.env.NEVA_LAN_IP) {
    const lan = http.createServer((req, res) =>
      server.emit("request", req, res),
    );
    lan.on("upgrade", (req, socket, head) =>
      server.emit("upgrade", req, socket, head),
    );
    lan.on("error", (error) => {
      console.error("NEVA LAN:", error.code, "Check NEVA_LAN_IP in .env.mobile.local");
    });
    lan.listen(8787, process.env.NEVA_LAN_IP);
  }
  server.listen(8787, localWeb ? "127.0.0.1" : undefined, () =>
    console.log("Neva market API :8787"),
  );
}
module.exports = server;
