const key = process.env.DATABENTO_API_KEY?.trim();
if (!key) {
  console.error("Thiếu DATABENTO_API_KEY trong .env");
  process.exit(1);
}
// Full regular winter session. Include pre-open MBO to initialize the book.
const date = "2020-12-31";
async function quote(symbols, schema, start) {
  const query = new URLSearchParams({
    dataset: "XNAS.ITCH",
    symbols,
    schema,
    start: date + "T" + start + "Z",
    end: date + "T21:00:00Z",
    stype_in: "raw_symbol",
    mode: "historical",
  });
  const res = await fetch(
    "https://hist.databento.com/v0/metadata.get_cost?" + query,
    {
      headers: {
        Authorization: "Basic " + Buffer.from(key + ":").toString("base64"),
      },
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    },
  );
  if (!res.ok) throw Error(symbols + " HTTP " + res.status);
  const price = await res.json();
  if (!Number.isFinite(price) || price < 0) throw Error("Báo giá không hợp lệ");
  console.log(symbols, schema, price, "USD");
  return price;
}
async function main() {
  const total =
    (await quote("MSFT", "mbo", "00:00:00")) +
    (await quote("SPY", "ohlcv-1m", "14:30:00")) +
    (await quote("QQQ", "ohlcv-1m", "14:30:00"));
  console.log(
    date,
    total,
    "USD",
    total
      ? Math.floor(125 / total) + " phiên tương đương với 125 USD"
      : "Không thể ngoại suy từ giá 0",
  );
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
