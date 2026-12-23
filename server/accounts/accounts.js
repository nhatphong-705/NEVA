const { stocks } = require("../../shared/instruments");
const { DatabaseSync } = require("node:sqlite");
const { randomUUID } = require("node:crypto");
const { settle } = require("../../shared/trading");
const { createAuth, hash } = require("./auth");
const { fail, readBody } = require("./request");
const { executeTrade } = require("./trade");
const { createReportStore } = require("../risk/report-store");
const symbols = new Set(stocks.map((s) => s.id));
function createAccounts(file) {
  const db = new DatabaseSync(file);

  db.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,verifier TEXT NOT NULL,state TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY,uid INTEGER REFERENCES users(id),expires INTEGER);
 CREATE TABLE IF NOT EXISTS reports(uid INTEGER REFERENCES users(id),symbol TEXT,day TEXT,PRIMARY KEY(uid,symbol,day));
 CREATE TABLE IF NOT EXISTS report_mail(uid INTEGER REFERENCES users(id),symbol TEXT,day TEXT,status TEXT,updated INTEGER,PRIMARY KEY(uid,symbol,day));`);
  const stmt = (s) => db.prepare(s);
  const reports = createReportStore(stmt);
  const { current, view, authenticate } = createAuth(stmt);
  async function handle(req, res, key, user, quotes) {
    function send(data) {
      res.end(JSON.stringify(data));
    }
    try {
      if (key === "api/me" && req.method === "GET") return send(view(user));
      const data = await readBody(req);
      if (key === "api/register" || key === "api/login") {
        return send(await authenticate(key, data, req.socket.remoteAddress));
      }
      const token = req.headers.authorization?.slice(7);
      user = current(token);
      if (!user) fail(401, "Phiên đăng nhập đã hết hạn.");
      if (key === "api/revoke-others") {
        const result = stmt(
          "DELETE FROM sessions WHERE uid=? AND digest<>?",
        ).run(user.id, hash(token));
        return send({ revoked: result.changes });
      }
      if (key === "api/logout") {
        stmt("DELETE FROM sessions WHERE digest=?").run(hash(token));
        return send({ ok: true });
      }
      const state = JSON.parse(user.state),
        { id } = data;

      const watchable =
        key === "api/watch" &&
        (state.watch.includes(id) ||
          require("../market/asset-catalog").known(id));
      const removingAlert =
        key === "api/price-alerts" && data.action === "remove";
      if (
        key !== "api/profile" &&
        key !== "api/trade" &&
        key !== "api/push-token" &&
        !removingAlert &&
        !watchable &&
        !symbols.has(id)
      )
        fail(400, "Mã không hợp lệ.");
      if (data.version !== state.version)
        fail(409, "Dữ liệu đã thay đổi. Kiểm tra lại tài khoản.");
      if (key === "api/profile") {
        function field(name, limit) {
          const value = data[name] ?? "";
          if (
            typeof value !== "string" ||
            value.length > limit ||
            /[\x00-\x1f\x7f\u202a-\u202e]/.test(value)
          )
            fail(400, "Thông tin hồ sơ không hợp lệ.");
          return value.normalize("NFC").trim().replace(/\s+/g, " ");
        }
        const name = field("name", 60),
          city = field("city", 60),
          phone = field("phone", 24);
        if (
          phone &&
          (!/^\+?[\d ()-]+$/.test(phone) ||
            !/^\d{7,15}$/.test(phone.replace(/\D/g, "")))
        )
          fail(400, "Số điện thoại cần từ 7 đến 15 chữ số.");
        if (
          !Number.isInteger(data.accent) ||
          data.accent < 0 ||
          data.accent > 4
        )
          fail(400, "Màu đại diện không hợp lệ.");
        state.profile = { name, city, phone, accent: data.accent };
      } else if (key === "api/watch") {
        state.watch = state.watch.includes(id)
          ? state.watch.filter((x) => x !== id)
          : [...state.watch, id];
      } else if (key === "api/push-token") {
        if (
          typeof data.token !== "string" ||
          !/^(?:Expo|Exponent)PushToken\[[A-Za-z0-9._-]+\]$/.test(data.token)
        )
          fail(400, "Mã thiết bị thông báo không hợp lệ.");
        const tokens = Array.isArray(state.pushTokens) ? state.pushTokens : [];
        state.pushTokens = data.remove
          ? tokens.filter((token) => token !== data.token)
          : [...new Set([...tokens, data.token])].slice(-8);
      } else if (key === "api/price-alerts") {
        const alerts = Array.isArray(state.priceAlerts) ? state.priceAlerts : [];
        if (data.action === "remove") {
          const next = alerts.filter((alert) => alert.id !== data.alertId);
          if (next.length === alerts.length) fail(404, "Không tìm thấy cảnh báo.");
          state.priceAlerts = next;
        } else if (data.action === "add") {
          if (!symbols.has(id)) fail(400, "Mã này chưa hỗ trợ cảnh báo giá.");
          if (!state.pushTokens?.length)
            fail(409, "Hãy bật thông báo trên thiết bị trước khi tạo cảnh báo.");
          if (
            !["above", "below"].includes(data.direction) ||
            !Number.isFinite(data.target) ||
            data.target <= 0
          )
            fail(400, "Nhập chiều và mức giá cảnh báo hợp lệ.");
          if (alerts.filter((alert) => alert.status === "active").length >= 20)
            fail(409, "Mỗi tài khoản có thể tạo tối đa 20 cảnh báo đang bật.");
          const quote = quotes()?.quotes?.[id];
          state.priceAlerts = [
            {
              id: randomUUID(),
              symbol: id,
              direction: data.direction,
              target: data.target,
              createdAt: Date.now(),
              initialPrice: quote?.p > 0 ? quote.p : null,
              status: "active",
            },
            ...alerts,
          ];
        } else {
          fail(400, "Thao tác cảnh báo giá không hợp lệ.");
        }
      } else if (key === "api/trade") {
        state.account = executeTrade(state.account, data, quotes);
      } else fail(404, "Không hỗ trợ thao tác này.");
      state.version++;
      stmt("UPDATE users SET state=? WHERE id=?").run(
        JSON.stringify(state),
        user.id,
      );
      send(state);
    } catch (e) {
      res.statusCode = e.status || 500;
      send({
        message: e.status ? e.message : "Máy chủ chưa xử lý được yêu cầu.",
      });
    }
  }
  return {
    hasActivePriceAlerts() {
      return stmt("SELECT state FROM users").all().some((row) =>
        JSON.parse(row.state).priceAlerts?.some(
          (alert) => alert.status === "active",
        ),
      );
    },
    async evaluatePriceAlerts(quotes, sendPush) {
      const sends = [];
      for (const row of stmt("SELECT id,state FROM users").all()) {
        const state = JSON.parse(row.state),
          alerts = state.priceAlerts || [];
        let changed = false;
        for (const alert of alerts) {
          const quote = quotes?.[alert.symbol];
          if (
            alert.status !== "active" ||
            !(quote?.p > 0) ||
            !Number.isFinite(Date.parse(quote.time)) ||
            Date.now() - Date.parse(quote.time) > 120000 ||
            Date.parse(quote.time) <= alert.createdAt
          )
            continue;
          const reached =
            alert.direction === "above"
              ? quote.p >= alert.target
              : quote.p <= alert.target;
          if (!reached) continue;
          Object.assign(alert, {
            status: "triggered",
            triggeredAt: Date.now(),
            triggeredPrice: quote.p,
          });
          changed = true;
          if (state.pushTokens?.length)
            sends.push({
              tokens: state.pushTokens,
              payload: {
                title: alert.symbol + " đã chạm mức giá",
                body:
                  "Giá " +
                  alert.symbol +
                  " hiện là $" +
                  quote.p +
                  " (mức cảnh báo $" +
                  alert.target +
                  ").",
                data: { type: "price-alert", symbol: alert.symbol },
              },
            });
        }
        if (changed) {
          state.version++;
          stmt("UPDATE users SET state=? WHERE id=?").run(
            JSON.stringify(state),
            row.id,
          );
        }
      }
      for (const { tokens, payload } of sends) {
        try {
          await sendPush(tokens, payload);
        } catch (error) {
          console.warn("NEVA push notification failed:", error.message);
        }
      }
    },
    settlePerps(quotes, ready = true) {
      const held = new Set();
      const rows = stmt(
        `SELECT id,state FROM users WHERE json_extract(state,'$.account.positions') LIKE '%"perp":true%'`,
      ).all();
      for (const row of rows) {
        const state = JSON.parse(row.state),
          previous = state.account;
        const next = ready ? settle(previous, quotes) : previous;
        for (const [id, p] of Object.entries(next.positions))
          if (p.size && p.perp) held.add(id);
        if (next !== previous) {
          state.account = next;
          state.version++;
          stmt("UPDATE users SET state=? WHERE id=?").run(
            JSON.stringify(state),
            row.id,
          );
        }
      }
      return [...held];
    },
    current,
    handle,
    close: () => db.close(),
    ...reports,
  };
}
module.exports = { createAccounts };
