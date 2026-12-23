const test = require("node:test");
const assert = require("node:assert/strict");
const { ingest } = require("../server/market/stream");
const { updateBars } = require("../shared/candles");
const { once } = require("node:events");
const http = require("node:http");
const { WebSocket, WebSocketServer } = require("ws");
const { attachStream } = require("../server/market/stream");

test(
  "switching equity focus moves the shared IEX trade subscription and updates the new candle",
  { timeout: 12000 },
  async (t) => {
    process.env.APCA_API_KEY_ID = "test";
    process.env.APCA_API_SECRET_KEY = "test";
    t.mock.method(global, "fetch", async () => ({
      ok: true,
      json: async () =>
        ["COST", "BRK.B"].map((symbol) => ({ symbol, name: symbol })),
    }));
    const upstream = new WebSocketServer({ port: 0, host: "127.0.0.1" });
    await once(upstream, "listening");
    const subscriptions = { trades: new Set(), quotes: new Set() };
    upstream.on("connection", (ws) => {
      const send = (data) => ws.send(JSON.stringify([data]));
      send({ T: "success", msg: "connected" });
      ws.on("message", (raw) => {
        const msg = JSON.parse(raw);
        if (msg.action === "auth")
          return send({ T: "success", msg: "authenticated" });
        for (const channel of ["trades", "quotes"])
          for (const id of msg[channel] || []) {
            if (msg.action === "subscribe") subscriptions[channel].add(id);
            else subscriptions[channel].delete(id);
          }
        assert.ok(subscriptions.trades.size + subscriptions.quotes.size <= 30);
        send({
          T: "subscription",
          trades: [...subscriptions.trades],
          quotes: [...subscriptions.quotes],
        });
        for (const id of msg.trades || [])
          if (msg.action === "subscribe")
            send({ T: "t", S: id, t: "2026-12-17T18:30:02Z", p: 101, s: 5 });
      });
    });
    const server = http.createServer();
    const down = attachStream(
      server,
      async (key, ids) =>
        Object.fromEntries(
          ids.map((id) => [
            id,
            { p: 100, prev: 99, time: "2026-12-17T18:30:00Z" },
          ]),
        ),
      "ws://127.0.0.1:" + upstream.address().port,
    );
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const client = new WebSocket(
      "ws://127.0.0.1:" + server.address().port + "/stream",
    );
    t.after(() => {
      client.terminate();
      down.close();
      server.close();
      upstream.close();
    });
    await once(client, "open");
    for (const focus of ["COST", "BRK.B"]) {
      client.send(JSON.stringify({ focus }));
      let packet;
      do {
        packet = JSON.parse((await once(client, "message"))[0]);
      } while (!packet.ticks[focus]);
      assert.equal(packet.quotes[focus].p, 101);
      assert.equal(updateBars([], 0, packet.ticks[focus])[0].v, 5);
      assert.equal(packet.streaming, true);
    }
    assert.equal(subscriptions.trades.has("COST"), false);
  },
);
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
