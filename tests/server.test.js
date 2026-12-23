const test = require("node:test");
const assert = require("node:assert/strict");
process.env.NEVA_DATABASE = ":memory:";
const user = { id: 1 };
const actual = require("../server/accounts/accounts").createAccounts;
const server = (() => {
  const accounts = require("../server/accounts/accounts");
  accounts.createAccounts = () => ({ current: () => user });
  const instance = require("../server");
  accounts.createAccounts = actual;
  return instance;
})();
test("market API handles missing keys, filters symbols and caches IEX responses", async (t) => {
  const handler = server.listeners("request")[0];
  async function request(url) {
    const res = {
      status: 200,
      setHeader() {},
      writeHead(status) {
        this.status = status;
        return this;
      },
      end(data) {
        this.data = data && JSON.parse(data);
      },
    };
    await handler({ url, method: "GET", headers: {} }, res);
    return res;
  }
  delete process.env.APCA_API_KEY_ID;
  assert.equal((await request("/quotes")).status, 503);
  assert.equal((await request("/BAD/0")).status, 503);
  process.env.APCA_API_KEY_ID = "test";
  process.env.APCA_API_SECRET_KEY = "test";
  const stub = t.mock.method(global, "fetch", async (url) => {
    if (url.includes("/v2/assets?"))
      return {
        ok: true,
        json: async () => [
          { symbol: "COST", name: "Costco Wholesale", exchange: "NASDAQ" },
          {
            symbol: "BRK.B",
            name: "Berkshire Hathaway Class B",
            exchange: "NYSE",
          },
        ],
      };
    assert.match(url, /feed=iex/);
    return {
      ok: true,
      json: async () =>
        url.includes("snapshots")
          ? {
              NVDA: {
                latestTrade: { p: 150 },
                prevDailyBar: { c: 100 },
                dailyBar: { o: 101, h: 160, l: 90, v: 1234 },
              },
            }
          : {
              bars: [
                { t: "2026-10-01T15:05:00Z" },
                { t: "2026-10-01T15:00:00Z" },
                { t: "2026-09-30T15:05:00Z" },
              ],
            },
    };
  });
  assert.equal((await request("/quotes")).data.NVDA.change, 50);
  assert.deepEqual((await request("/quotes")).data.NVDA.session, {
    o: 101,
    h: 160,
    l: 90,
    v: 1234,
  });
  const bars = (await request("/NVDA/0")).data;
  assert.equal(bars.length, 2);
  assert.ok(bars[0].t < bars[1].t);
  assert.equal(stub.mock.callCount(), 2);
  assert.equal((await request("/equities")).data[0].id, "COST");
  assert.equal((await request("/BRK.B/0")).data.length, 2);
  assert.equal((await request("/BAD/0")).status, 404);
});
