const { WebSocket, WebSocketServer } = require("ws");
const { stocks } = require("./market");
const symbols = stocks.map((s) => s.id);
// Basic rejected 16 trades + 16 quotes + 16 dailyBars (405).
// Keep every trade symbol. ETF quotes and session bars come from snapshots.
const quoteSymbols = symbols.slice(0, 12);
const endpoint = "wss://stream.data.alpaca.markets/v2/iex";

// Keep the entire intrasecond high, low and size when reducing ticks for the UI.
function ingest(state, event) {
  const { T, S, p, s, t } = event;
  if (!symbols.includes(S) || !Number.isFinite(Date.parse(t))) return;
  const q = (state.quotes[S] ??= {});
  if (T === "q") {
    if (q.quoteTime && Date.parse(t) < Date.parse(q.quoteTime)) return;
    Object.assign(q, {
      bid: event.bp,
      ask: event.ap,
      bidSize: event.bs,
      askSize: event.as,
      quoteTime: t,
    });
  } else if (T === "d") {
    q.session = { o: event.o, h: event.h, l: event.l, v: event.v };
  } else if (T === "t" && p > 0 && s > 0) {
    if (q.time && Date.parse(t) < Date.parse(q.time)) return;
    Object.assign(q, { p, time: t });
    if (q.prev) q.change = (p / q.prev - 1) * 100;
    if (q.session) {
      q.session.h = Math.max(q.session.h, p);
      q.session.l = Math.min(q.session.l, p);
    }
    const minute = t.slice(0, 16);
    const bucket = (state.ticks[S] ??= {});
    const b = (bucket[minute] ??= { t, o: p, h: p, l: p, c: p, v: 0 });
    b.c = p;
    b.h = Math.max(b.h, p);
    b.l = Math.min(b.l, p);
    b.v += s;
  }
}
function attachStream(server, load, url = endpoint, authorize, perps) {
  const wss = new WebSocketServer({
    server,
    path: "/stream",
    ...(authorize
      ? {
          verifyClient: ({ req }) =>
            authorize(
              req.headers["sec-websocket-protocol"]?.split(",")[1]?.trim(),
            ),
          handleProtocols: () => "neva",
        }
      : {}),
    maxPayload: 1024,
    perMessageDeflate: false,
  });
  const state = { quotes: {}, ticks: {}, status: "connecting", generation: 0 };
  let socket,
    timer,
    retry,
    delay = 1000,
    lastRx,
    subscribed = false,
    refreshing = false,
    nextRefresh = 0;
  function send(client, body) {
    if (client.readyState === 1 && client.bufferedAmount < 256000)
      client.send(body);
  }
  let updated = 0;
  wss.current = () => ({ ...state, updated, perps: perps?.current() });
  function publish() {
    updated = Date.now();
    const body = JSON.stringify(wss.current());
    for (const client of wss.clients) {
      if (authorize && !authorize(client.session)) client.close(4001);
      else send(client, body);
    }
    state.ticks = {};
  }
  async function snapshot(ws) {
    if (refreshing) return;
    refreshing = true;
    try {
      const fresh = await load("quotes");
      if (socket !== ws) return;
      for (const [id, q] of Object.entries(fresh)) {
        const old = state.quotes[id] || {};
        const current =
          Date.parse(old.time) >= Date.parse(q.time)
            ? { p: old.p, time: old.time }
            : {};
        const merged = { ...old, ...q, ...current };
        if (
          old.quoteTime &&
          (!q.quoteTime || Date.parse(old.quoteTime) > Date.parse(q.quoteTime))
        ) {
          Object.assign(merged, {
            bid: old.bid,
            ask: old.ask,
            quoteTime: old.quoteTime,
          });
        }
        merged.change = (merged.p / merged.prev - 1) * 100;
        state.quotes[id] = merged;
      }
      nextRefresh = Date.now() + 60000;
    } catch {
      nextRefresh = Date.now() + 10000;
    } finally {
      refreshing = false;
    }
  }
  function connect() {
    if (!wss.clients.size) return;
    const key = process.env.APCA_API_KEY_ID,
      secret = process.env.APCA_API_SECRET_KEY;
    if (!key || !secret) {
      state.status = "missing_keys";
      publish();
      return;
    }
    state.status = "connecting";
    lastRx = Date.now();
    subscribed = false;
    const ws = (socket = new WebSocket(url, { handshakeTimeout: 10000 }));
    ws.on("error", () => ws.terminate());
    ws.on("ping", () => {
      lastRx = Date.now();
    });
    ws.on("pong", () => {
      lastRx = Date.now();
    });
    ws.on("message", (raw) => {
      if (socket !== ws) return;
      lastRx = Date.now();
      try {
        for (const e of JSON.parse(raw.toString())) {
          if (e.T === "success" && e.msg === "connected")
            ws.send(JSON.stringify({ action: "auth", key, secret }));
          else if (e.T === "success" && e.msg === "authenticated")
            ws.send(
              JSON.stringify({
                action: "subscribe",
                trades: symbols,
                quotes: quoteSymbols,
              }),
            );
          else if (e.T === "subscription") {
            if (
              !symbols.every((id) => e.trades?.includes(id)) ||
              !quoteSymbols.every((id) => e.quotes?.includes(id))
            )
              return ws.terminate();
            subscribed = true;
            state.generation++;
            delay = 1000;
            nextRefresh = 0;
            snapshot(ws);
          } else if (e.T === "error") {
            console.warn("IEX subscription error", Number(e.code));
            state.status = "rejected";
            delay = 30000;
            ws.terminate();
            return;
          } else if (subscribed) ingest(state, e);
        }
      } catch {
        ws.terminate();
      }
    });
    ws.on("close", () => {
      if (socket !== ws) return;
      socket = null;
      subscribed = false;
      if (state.status !== "rejected") state.status = "offline";
      publish();
      if (wss.clients.size) {
        retry = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 30000);
      }
    });
  }
  wss.on("connection", (client, req) => {
    client.session = req.headers["sec-websocket-protocol"]
      ?.split(",")[1]
      ?.trim();
    client.on("error", () => client.terminate());
    if (wss.clients.size === 1) {
      connect();
      timer = setInterval(() => {
        if (socket && Date.now() - lastRx > 20000) socket.terminate();
        else if (socket?.readyState === 1 && Date.now() - lastRx > 8000)
          socket.ping();
        if (subscribed) {
          if (Date.now() > nextRefresh) snapshot(socket);
          state.status = symbols.every(
            (id) => state.quotes[id]?.prev > 0 && state.quotes[id]?.p > 0,
          )
            ? "online"
            : "loading";
        }
        publish();
      }, 1000);
    }
    send(client, JSON.stringify({ ...wss.current(), ticks: {} }));
    client.on("close", () => {
      if (wss.clients.size) return;
      clearInterval(timer);
      clearTimeout(retry);
      const old = socket;
      socket = null;
      old?.terminate();
      subscribed = false;
      state.status = "connecting";
      state.ticks = {};
      state.quotes = {};
    });
  });
  return wss;
}
module.exports = { attachStream, ingest };
