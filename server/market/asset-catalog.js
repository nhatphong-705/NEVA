const { stocks } = require("../../shared/instruments");
const defaults = new Set(stocks.map((s) => s.id));
const validTicker = /^[A-Z0-9][A-Z0-9.-]{0,19}$/;
let byId = new Map(),
  expires = 0,
  pending;

async function catalog() {
  if (Date.now() < expires) return byId;
  if (!pending)
    pending = refresh().finally(() => {
      pending = null;
    });
  return pending;
}
async function refresh() {
  const key = process.env.APCA_API_KEY_ID;
  const host = key?.startsWith("PK")
    ? "paper-api.alpaca.markets"
    : "api.alpaca.markets";
  try {
    const response = await fetch(
      "https://" + host + "/v2/assets?status=active&asset_class=us_equity",
      {
        signal: AbortSignal.timeout(12000),
        headers: {
          "APCA-API-KEY-ID": key,
          "APCA-API-SECRET-KEY": process.env.APCA_API_SECRET_KEY,
        },
      },
    );
    if (!response.ok) throw Error("Alpaca assets HTTP " + response.status);
    const assets = await response.json();
    const next = new Map();
    for (const { symbol, name, exchange } of assets) {
      if (validTicker.test(symbol) && name)
        next.set(symbol, { id: symbol, name, exchange });
    }
    if (!next.size) throw Error("Empty equity catalog");
    byId = next;
    expires = Date.now() + 6 * 3600000;
  } catch (error) {
    if (!byId.size) throw error;
    expires = Date.now() + 60000;
  }
  return byId;
}
function known(id) {
  return defaults.has(id) || byId.has(id);
}
async function supported(id) {
  return known(id) || (validTicker.test(id) && (await catalog()).has(id));
}
module.exports = { catalog, known, supported, validTicker };
