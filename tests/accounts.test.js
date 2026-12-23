const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { Readable } = require("node:stream");
const { createAccounts } = require("../server/accounts/accounts");
const { wordlist } = require("@scure/bip39/wordlists/english");
test("registration, isolation, quotes, version and session revocation", async (t) => {
  const store = createAccounts(":memory:");
  t.after(() => store.close());
  const feed = { status: "online", quotes: { MSFT: { p: 110 } } };
  async function req(route, data, token = "") {
    const request = Object.assign(Readable.from([JSON.stringify(data)]), {
      headers: {
        authorization: "Bearer " + token,
        "content-type": "application/json",
      },
      socket: { remoteAddress: "test" },
      method: "POST",
    });
    const res = {
      statusCode: 200,
      end(v) {
        this.body = JSON.parse(v);
      },
    };
    await store.handle(request, res, "api/" + route, null, () => feed);
    return res;
  }
  let first;
  for (const email of ["a@example.org", "b@example.org"]) {
    const reg = await req("register", { email });
    const { phrase } = reg.body;
    assert.equal(phrase.split(" ").length, 6);
    assert.ok(phrase.split(" ").every((x) => wordlist.includes(x)));
    assert.equal((await req("register", { email })).statusCode, 409);
    assert.equal(
      (
        await req("login", {
          email,
          phrase: phrase.split(" ").reverse().join(" "),
        })
      ).statusCode,
      401,
    );
    const login = await req("login", { email, phrase });
    const token = login.body.token;
    assert.ok(token);
    assert.deepEqual(login.body.watch, []);
    assert.deepEqual(login.body.account.history, []);
    if (!first) {
      first = token;
      const watch = await req("watch", { id: "MSFT", version: 0 }, token);
      assert.deepEqual(watch.body.watch, ["MSFT"]);
      const order = {
        id: "MSFT",
        product: "xyz",
        sign: 1,
        qty: 2,
        leverage: 10,
        price: 1,
        version: 1,
      };
      assert.equal((await req("trade", order, token)).statusCode, 409);
      feed.updated = Date.now();
      feed.quotes.MSFT.time = new Date().toISOString();
      assert.equal((await req("trade", order, token)).statusCode, 409);
      feed.xyzReady = true;
      feed.perps = {
        MSFT: {
          perp: true,
          p: 109.98,
          ask: 110,
          bid: 109.95,
          time: feed.quotes.MSFT.time,
          quoteTime: feed.quotes.MSFT.time,
        },
      };
      feed.quotes.MSFT.p = 98;
      assert.equal(
        (await req("trade", order, token)).body.account.positions.MSFT.avg,
        110,
      );
      assert.equal((await req("trade", order, token)).statusCode, 409);
      assert.equal(
        JSON.parse(store.current(token).state).account.positions.MSFT.margin,
        22,
      );
      feed.perps.XYZ100 = { ...feed.perps.MSFT };
      const indexOrder = { ...order, id: "XYZ100", version: 2 };
      assert.equal(
        (await req("trade", indexOrder, token)).body.account.positions.XYZ100
          .size,
        2,
      );
      delete feed.perps.XYZ100;
      assert.equal(
        (await req("trade", { ...indexOrder, version: 3 }, token)).statusCode,
        400,
      );
      store.remember(store.current(token).id, "MSFT", "2026-12-15");
    } else
      assert.equal(store.latest(store.current(token).id, "MSFT"), undefined);
  }
  assert.equal(
    JSON.parse(store.current(first).state).account.history.length,
    2,
  );
  await req("logout", {}, first);
  assert.ok(!store.current(first));
});

test("price alerts trigger once from a fresh quote and persist without schema changes", async (t) => {
  const store = createAccounts(":memory:");
  t.after(() => store.close());
  const feed = { quotes: { MSFT: { p: 110, time: new Date().toISOString() } } };
  async function req(route, data, token = "") {
    const request = Object.assign(Readable.from([JSON.stringify(data)]), {
      headers: {
        authorization: "Bearer " + token,
        "content-type": "application/json",
      },
      socket: { remoteAddress: "alerts-test" },
      method: "POST",
    });
    const res = {
      statusCode: 200,
      end(value) {
        this.body = JSON.parse(value);
      },
    };
    await store.handle(request, res, "api/" + route, null, () => feed);
    return res;
  }

  const { phrase } = (await req("register", { email: "alerts@example.org" }))
    .body;
  const { token } = (
    await req("login", { email: "alerts@example.org", phrase })
  ).body;
  const registered = await req(
    "push-token",
    { token: "ExponentPushToken[test-device]", version: 0 },
    token,
  );
  assert.equal(registered.statusCode, 200);
  assert.equal(
    (
      await req(
        "push-token",
        { token: "not-a-push-token", version: 1 },
        token,
      )
    ).statusCode,
    400,
  );
  const added = await req(
    "price-alerts",
    { action: "add", id: "MSFT", direction: "above", target: 109, version: 1 },
    token,
  );
  assert.equal(added.statusCode, 200);
  assert.equal(added.body.priceAlerts[0].status, "active");

  const sent = [];
  await store.evaluatePriceAlerts(
    { MSFT: { p: 110, time: new Date(Date.now() - 180000).toISOString() } },
    async (...args) => sent.push(args),
  );
  assert.equal(sent.length, 0);
  assert.equal(
    JSON.parse(store.current(token).state).priceAlerts[0].status,
    "active",
  );

  await new Promise((resolve) => setTimeout(resolve, 5));
  const quote = { MSFT: { p: 110, time: new Date().toISOString() } };
  await store.evaluatePriceAlerts(quote, async (...args) => sent.push(args));
  await store.evaluatePriceAlerts(quote, async (...args) => sent.push(args));
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0][0], ["ExponentPushToken[test-device]"]);
  const state = JSON.parse(store.current(token).state);
  assert.equal(state.priceAlerts[0].status, "triggered");
  assert.equal(state.version, 3);
  const removed = await req(
    "price-alerts",
    { action: "remove", alertId: state.priceAlerts[0].id, version: 3 },
    token,
  );
  assert.equal(removed.statusCode, 200);
  assert.deepEqual(removed.body.priceAlerts, []);
});
