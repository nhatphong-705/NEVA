const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
process.env.NEVA_DATABASE = ":memory:";
let price = 100;
const xyz =
  process.env.NEVA_TEST_XYZ === "1"
    ? require("../../server/market/perpetual").startPerps()
    : null;
xyz?.setViewers(["NVDA"]);
const accounts = require("../../server/accounts/accounts");
const create = accounts.createAccounts;
accounts.createAccounts = (...args) => {
  const db = create(...args);
  return {
    ...db,
    handle: (req, res, key, user) =>
      db.handle(req, res, key, user, () => ({
        status: "online",
        updated: Date.now(),
        xyzReady: xyz?.ready() ?? true,
        perps: xyz?.current() || {
          NVDA: {
            perp: true,
            p: price,
            ask: price,
            bid: price,
            time: new Date().toISOString(),
            quoteTime: new Date().toISOString(),
          },
        },
        quotes: { NVDA: { p: price, time: new Date().toISOString() } },
      })),
  };
};
const server = require("../../server");
accounts.createAccounts = create;
const { once } = require("node:events");
(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const b = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await b.newPage({ viewport: { width: 1360, height: 820 } });
    // React Native Web may remount controls at a responsive breakpoint.
    async function resize(viewport) {
      await page.setViewportSize(viewport);
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
    }
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message.slice(0, 90));
    });
    page.setDefaultTimeout(10000);
    const origin = "http://127.0.0.1:8787";
    await page.route(origin + "/**", async (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname;
      if (xyz && path.startsWith("/perp/")) {
        const [, , id, range] = path.split("/");
        if (!Object.hasOwn(xyz.current(), id))
          return route.fulfill({ status: 404, json: {} });
        return route.fulfill({
          json: await require("../../server/market/perpetual").candles(
            id,
            Number(range),
          ),
        });
      }
      if (
        path.startsWith("/api/") ||
        path.startsWith("/risk/") ||
        (process.env.NEVA_TEST_NEWS && path.startsWith("/news"))
      ) {
        const response = await route.fetch({
          url: "http://127.0.0.1:" + server.address().port + path,
        });
        return route.fulfill({ response });
      }
      if (
        path === "/" ||
        path.startsWith("/assets/") ||
        path.startsWith("/_expo/")
      )
        return route.fulfill({
          path: "dist" + (path === "/" ? "/index.html" : path),
        });
      return route.fulfill({ status: 503, json: {} });
    });
    await page.routeWebSocket("**/stream", (ws) => {
      const quotes = Object.fromEntries(
        require("../../shared/instruments").stocks.map(({ id }) => [
          id,
          {
            p: 100,
            prev: 100,
            change: 0,
            bid: 99,
            ask: 101,
            time: new Date().toISOString(),
            session: { o: 100, h: 100, l: 100, v: 1 },
          },
        ]),
      );
      const send = () =>
        ws.send(
          JSON.stringify({
            status: "online",
            generation: 1,
            quotes,
            ticks: {},
            xyzReady: xyz?.ready() ?? true,
            perps: xyz?.current() || {
              NVDA: {
                ...quotes.NVDA,
                perp: true,
                oracle: 100,
                oi: 1500,
                funding: 0.0001,
                time: new Date().toISOString(),
                quoteTime: new Date().toISOString(),
                bid: 100,
                ask: 100,
              },
            },
          }),
        );
      send();
      const timer = setInterval(send, 1000).unref();
      ws.onClose(() => clearInterval(timer));
    });
    const click = (name) =>
      page.getByText(name, { exact: true }).first().click();
    await page.goto(origin);
    await page.getByText("Vào NEVA").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: ".expo/previews/preview-auth-web.png" });
    await resize({ width: 390, height: 844 });
    await click("Đăng ký");
    await page.screenshot({ path: ".expo/previews/preview-auth-mobile.png" });
    await page.getByLabel("Email", { exact: true }).fill("browser@example.org");
    const req = page.waitForResponse((r) => r.url().endsWith("/api/register"));
    await click("Tạo sáu từ đăng nhập");
    const { phrase } = await (await req).json();
    await page.getByText("Lưu sáu từ của bạn").waitFor();
    const body = await page.locator("body").innerText();
    assert.ok(phrase.split(" ").every((w) => body.includes(w)));
    assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
    await click("Tôi đã lưu, đến đăng nhập");
    await page.getByLabel("Sáu từ đăng nhập", { exact: true }).fill(phrase);
    await click("Vào NEVA");
    if (process.env.NEVA_TEST_NEWS) {
      await resize({ width: 1440, height: 900 });
      const first = page.getByLabel(/^Đọc tin /).first();
      await first.waitFor({ timeout: 18000 });
      const before = await first.boundingBox();
      await page.waitForTimeout(850);
      assert.ok((await first.boundingBox()).x < before.x);
      await page.getByLabel("Tạm dừng tiêu đề").click();
      await first.click();
      await page.getByText("Tin chứng khoán Mỹ", { exact: true }).waitFor();
      await page
        .getByText("Bản dịch tự động", { exact: true })
        .waitFor({ timeout: 30000 });
      await page.waitForTimeout(3000);
      await page
        .waitForFunction(
          () =>
            /[^\x00-\x7F]/.test(
              document
                .querySelector('[aria-label^="Đọc tin "]')
                ?.getAttribute("aria-label")
                .slice(8) || "",
            ),
          null,
          { timeout: 18000 },
        )
        .catch(() => {});
      await page.screenshot({ path: ".expo/previews/preview-news-web.png" });
      await click("Xem bản gốc");
      await click("Tiếng Việt");
      await click("Tin tiếp");
      await page.getByText(/^2 \/ \d+$/).waitFor();
      await click("Tin trước");
      await page.getByText(/^1 \/ \d+$/).waitFor();
      const related = page.getByLabel(/^Tin liên quan /).first();
      if (await related.count()) {
        await related.click();
        await page.waitForTimeout(400);
        await page.screenshot({
          path: ".expo/previews/preview-news-related.png",
        });
        await first.click();
      }
      for (const width of [768, 390, 320]) {
        await resize({ width, height: 844 });
        await page.waitForTimeout(280);
        assert.equal(
          await page.evaluate(() => document.body.scrollWidth),
          width,
        );
        await page.screenshot({
          path: ".expo/previews/preview-news-" + width + ".png",
        });
      }
      await click("Danh sách tin");
      await resize({ width: 390, height: 844 });
      await page.waitForTimeout(280);
      await page.screenshot({ path: ".expo/previews/preview-news-list.png" });
      await page.getByLabel("Tìm tin tức").fill("META");
      await page.getByText("META", { exact: true }).last().waitFor();
      await click("Đang theo dõi");
      await page.getByText(/Thêm mã vào danh sách/).waitFor();
      assert.deepEqual(errors, []);
      console.log(
        "News ticker, article, translation, watchlist and search passed",
      );
      return;
    }
    if (process.env.NEVA_PREVIEW_META_DAY) {
      const day = process.env.NEVA_PREVIEW_META_DAY;
      assert.match(day, /^\d{4}-\d{2}-\d{2}$/);
      const report = require("../../.risk-cache/" + day + "/META.json");
      assert.equal(report.summary.day, day);
      await page.route("**/risk/jobs/latest/META", (route) =>
        route.fulfill({ json: { report } }),
      );
      await click("Rủi ro");
      await page.getByLabel("Chọn META", { exact: true }).click();
      const date = day.split("-").reverse().join("/") + " · Giờ New York";
      for (const width of [390, 1360]) {
        await resize({ width, height: 900 });
        await page.getByText(date, { exact: true }).waitFor();
        await page.getByText("Tín hiệu trong phiên", { exact: true }).waitFor();
        assert.doesNotMatch(
          await page.locator("body").innerText(),
          /Phút cảnh báo|\d+\s*\/\s*390\b/i,
        );
        await page
          .getByText("Phiên phân tích", { exact: true })
          .scrollIntoViewIfNeeded();
        await page.waitForTimeout(450);
        assert.equal(
          await page.evaluate(() => document.body.scrollWidth),
          width,
        );
        await page.screenshot({
          path: ".expo/previews/preview-meta-" + width + ".png",
        });
      }
      assert.deepEqual(errors, []);
      console.log("META date passed", date);
      return;
    }
    const chart =
      xyz &&
      page.waitForResponse((r) => r.url().endsWith("/perp/NVDA/0") && r.ok(), {
        timeout: 20000,
      });
    await click("Trade demo");
    if (xyz) {
      const candles = await (await chart).json();
      assert.ok(candles.length > 0);
      await page.getByText("Funding / giờ").waitFor();
      await page.getByText("Sổ lệnh", { exact: true }).waitFor();
      for (const [width, height] of [
        [1440, 920],
        [1120, 800],
        [1024, 820],
        [768, 930],
        [390, 844],
      ]) {
        await resize({ width, height });
        await page.waitForTimeout(450);
        assert.equal(
          await page.evaluate(() => document.body.scrollWidth),
          width,
        );
        await page.screenshot({
          path: ".expo/previews/preview-desk-" + width + ".png",
          fullPage: true,
        });
        if (width === 1440) {
          await page.getByLabel("Mã tiếp theo", { exact: true }).click();
          await page.getByLabel("Mã trước", { exact: true }).click();
        }
        if (width === 390) {
          await click("Sổ lệnh");
          await page.getByText("Giá oracle", { exact: true }).waitFor();
          await click("Sổ lệnh");
        }
      }
      await page
        .getByLabel("Đòn bẩy 10×", { exact: true })
        .scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await page.getByLabel("Đòn bẩy 10×", { exact: true }).click();
      assert.equal(
        await page.getByLabel("Đòn bẩy", { exact: true }).inputValue(),
        "10",
      );
      await click("Xem lại lệnh");
      await click("Xác nhận mua");
      await page.getByText("Đóng vị thế (10)").waitFor();
      for (const width of [1360, 390]) {
        await resize({ width, height: 930 });
        await page.waitForTimeout(500);
        await page
          .getByText("NVDA · PERP", { exact: true })
          .first()
          .scrollIntoViewIfNeeded();
        await page.waitForTimeout(900);
        await page.screenshot({
          path: ".expo/previews/preview-perp-" + width + ".png",
        });
        assert.equal(
          await page.evaluate(() => document.body.scrollWidth),
          width,
        );
      }
      await page.getByText("Đóng vị thế (10)").scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await click("Đóng vị thế (10)");
      await click("Xác nhận bán");
      await page.getByText("NVDA · Đã đóng vị thế").waitFor();
      assert.deepEqual(errors, []);
      console.log(
        "XYZ live round trip passed",
        candles.length,
        xyz.current().NVDA.p,
      );
      return;
    }
    const leverage = page.getByLabel("Đòn bẩy", { exact: true });
    await page.getByLabel("Đòn bẩy 10×", { exact: true }).click();
    assert.equal(await leverage.inputValue(), "10");
    await leverage.fill("3,5");
    await page
      .getByText(/285[.,]71 USD/)
      .first()
      .waitFor();
    for (const width of [390, 1360]) {
      await resize({ width, height: 860 });
      await leverage.scrollIntoViewIfNeeded();
      await page.waitForTimeout(350);
      await page.screenshot({
        path: ".expo/previews/preview-leverage-" + width + ".png",
      });
      assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
    }
    await page.getByLabel("Số hợp đồng", { exact: true }).fill("100");
    await leverage.fill("20");
    await click("Xem lại lệnh");
    const buy = page.getByText("Xác nhận mua", { exact: true });
    await buy.waitFor({ timeout: 5000 });
    for (const [width, height] of [
      [1360, 820],
      [390, 844],
      [320, 620],
    ]) {
      await resize({ width, height });
      await page.waitForTimeout(350);
      const rect = await buy.boundingBox();
      assert.ok(
        rect.y > 0 &&
          rect.y + rect.height <= height &&
          rect.x + rect.width <= width,
      );
      await page.screenshot({
        path: ".expo/previews/preview-order-" + width + ".png",
      });
    }
    await click("Sửa lệnh");
    await click("Bán / Short");
    await click("Xem lại lệnh");
    await page
      .getByText("Xác nhận bán", { exact: true })
      .waitFor({ timeout: 5000 });
    await click("Sửa lệnh");
    await resize({ width: 1360, height: 860 });
    await leverage.fill("0");
    await page.getByText("Nhập đòn bẩy từ 1×.").waitFor();
    console.log("Leverage UI passed");
    const contracts = page.getByLabel("Số hợp đồng", { exact: true });
    for (const [exit, amount, width] of [
      [99.5, "+$50.00", 390],
      [101, "−$100.00", 1360],
      [100, "$0.00", 320],
    ]) {
      await resize({ width, height: 820 });
      price = 100;
      await click("Bán / Short");
      await contracts.fill("100");
      await leverage.fill("20");
      await click("Xem lại lệnh");
      await click("Xác nhận bán");
      await page.getByText("Đóng vị thế (-100)").waitFor();
      assert.equal(await page.getByText(/^Đã khớp/).count(), 0);
      await click("Đóng vị thế (-100)");
      price = exit;
      await click("Xác nhận mua");
      const receipt = page
        .getByRole("alert")
        .filter({ hasText: "Đã đóng vị thế" });
      await receipt.getByText(amount, { exact: true }).waitFor();
      assert.equal(await contracts.inputValue(), "10");
      assert.equal(await leverage.inputValue(), "1");
      await page.getByText("Giá mua · Ask", { exact: true }).waitFor();
      assert.equal(
        await page
          .getByText(/^Đã khớp|^Tài khoản demo$|^Đóng vị thế \(/)
          .count(),
        0,
      );
      await page.screenshot({
        path: ".expo/previews/preview-receipt-" + width + ".png",
      });
      await page.getByLabel("Ẩn kết quả").click();
    }
    await click("Danh mục");
    await page.getByText("Tài sản ròng (USD)").first().waitFor();
    assert.equal(await page.getByText("Sức mua và rủi ro").count(), 0);
    const checkHistory = async () => {
      const fills = page.getByLabel("Giao dịch NVDA", { exact: true });
      await fills.first().waitFor();
      assert.equal(await fills.count(), 6);
      assert.ok((await fills.nth(2).innerText()).includes("-100.00"));
      assert.ok((await fills.nth(4).innerText()).includes("+50.00"));
      assert.equal(await page.getByText("Chưa có vị thế mở").count(), 0);
    };
    await checkHistory();
    await click("Vị thế (0)");
    await click("Lệnh khớp gần nhất");
    await checkHistory();
    await resize({ width: 1360, height: 860 });
    await checkHistory();
    console.log("Close receipts and portfolio passed");
    await click("Rủi ro");
    await page.getByText("Tiến hành phân tích").waitFor();
    assert.equal(await page.getByText(/Xem mẫu/).count(), 0);
    const profile = () =>
      page.getByLabel("Hồ sơ cá nhân", { exact: true }).click();
    await profile();
    await click("Chỉnh sửa");
    await page.getByLabel("Tên hiển thị").fill("Minh Anh");
    await page.getByLabel("Thành phố").fill("Đà Nẵng");
    await page.getByLabel("Xanh lam").click();
    await click("Lưu thay đổi");
    await page.getByText("Đã lưu hồ sơ.").waitFor();
    await page.getByLabel("Đóng", { exact: true }).click();
    await profile();
    for (const [width, height] of [
      [390, 844],
      [1360, 920],
      [320, 720],
    ]) {
      await resize({ width, height });
      await page.waitForTimeout(250);
      assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
      await page.screenshot({
        path: ".expo/previews/preview-profile-" + width + ".png",
      });
    }
    await click("Đăng xuất");
    await page.getByLabel("Email", { exact: true }).fill("browser@example.org");
    await page.getByLabel("Sáu từ đăng nhập", { exact: true }).fill(phrase);
    await click("Vào NEVA");
    await click("Danh mục");
    await checkHistory();
    console.log("History persisted after sign-in");
    await profile();
    await page.getByText("Đà Nẵng").first().waitFor();
    await page.getByLabel("Ẩn hoặc hiện số dư").click();
    await page.getByText("••••••", { exact: true }).waitFor();
    await click("Đăng xuất các phiên khác");
    await click("Xác nhận đăng xuất");
    await page.getByText("Chỉ có phiên hiện tại.").waitFor();
    console.log(
      "Profile saved across logins, privacy toggle and session controls passed",
    );
    await click("Đăng xuất");
    await page.getByText("Vào NEVA").waitFor();
    assert.deepEqual(errors, []);
    console.log("Registration, phrase, sign-in, risk and logout passed");
  } finally {
    xyz?.close();
    await b.close();
    server.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 550));
  process.exitCode = 1;
});
