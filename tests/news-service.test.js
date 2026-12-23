const { test } = require("node:test");
const assert = require("node:assert/strict");
const news = require("../server/news/news-service");
const article = {
  id: 1,
  headline: "A &amp; B",
  content: "<p>Text</p><script>ignored</script>",
  symbols: ["META"],
  created_at: "2026-12-15T09:30:00Z",
  url: "javascript:bad",
};
test("news filters unrelated articles, deduplicates and removes markup", () => {
  const result = news.normalize([
    article,
    article,
    { ...article, id: 2, symbols: ["UNKNOWN"] },
    {
      ...article,
      id: 3,
      created_at: "2026-12-16T12:00:00Z",
      content: "",
      summary: "summary",
    },
  ]);
  assert.deepEqual(
    result.map((n) => n.id),
    ["3", "1"],
  );
  assert.equal(result[0].body, "summary");
  assert.equal(result[1].title, "A & B");
  assert.equal(result[1].body, "Text");
  assert.equal(result[1].url, null);
});
test("news shares concurrent downloads and preserves original articles during outage", async (t) => {
  delete process.env.GROQ_API_KEY;
  let calls = 0;
  t.mock.method(global, "fetch", async () => {
    if (++calls > 1) throw Error("offline");
    return { ok: true, json: async () => ({ news: [article] }) };
  });
  const [a, b] = await Promise.all([news.latest(), news.latest()]);
  assert.equal(calls, 1);
  assert.equal(a.items[0].id, b.items[0].id);
  assert.equal(a.stale, false);
  t.mock.method(Date, "now", () => a.updated + 61000);
  const cached = await news.latest();
  assert.equal(cached.stale, true);
  assert.equal(cached.items[0].body, "Text");
  await assert.rejects(news.translation("2"));
});
