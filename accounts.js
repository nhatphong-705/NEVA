const { DatabaseSync } = require("node:sqlite");
const {
  randomBytes,
  randomInt,
  createHash,
  timingSafeEqual,
  scrypt,
} = require("node:crypto");
const { wordlist } = require("@scure/bip39/wordlists/english");
const {
  stocks,
  trade,
  settle,
  execution,
  freshPerp,
  liquidation,
  perpIds,
} = require("./market");
const hash = (t) => createHash("sha256").update(t).digest("hex");
const symbols = new Set(stocks.map((s) => s.id));
const derive = (phrase, salt) =>
  require("node:util").promisify(scrypt)(phrase, salt, 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 192 * 1024 * 1024,
  });
const fail = (status, message) => {
  throw Object.assign(Error(message), { status });
};
function createAccounts(file) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,verifier TEXT NOT NULL,state TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY,uid INTEGER REFERENCES users(id),expires INTEGER);
 CREATE TABLE IF NOT EXISTS reports(uid INTEGER REFERENCES users(id),symbol TEXT,day TEXT,PRIMARY KEY(uid,symbol,day));
 CREATE TABLE IF NOT EXISTS report_mail(uid INTEGER REFERENCES users(id),symbol TEXT,day TEXT,status TEXT,updated INTEGER,PRIMARY KEY(uid,symbol,day));`);
  const stmt = (s) => db.prepare(s);
  const limits = new Map();
  let pending = 0;
  function current(token) {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return;
    return stmt(
      "SELECT users.id,email,state FROM sessions JOIN users ON users.id=uid WHERE digest=? AND expires>?",
    ).get(hash(token), Date.now());
  }
  function view(user) {
    return { email: user.email, ...JSON.parse(user.state) };
  }
  async function handle(req, res, key, user, quotes) {
    function send(data) {
      res.end(JSON.stringify(data));
    }
    try {
      if (key === "api/me" && req.method === "GET") return send(view(user));
      if (req.method !== "POST") fail(405, "Phương thức không hỗ trợ.");
      if (!req.headers["content-type"]?.startsWith("application/json"))
        fail(415, "Cần dữ liệu JSON.");
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) fail(413, "Yêu cầu quá dài.");
      }
      let data;
      try {
        data = JSON.parse(raw);
      } catch {}
      if (!data || typeof data !== "object") fail(400, "Yêu cầu không hợp lệ.");
      if (key === "api/register" || key === "api/login") {
        const ip = req.socket.remoteAddress,
          now = Date.now();
        for (const [k, v] of limits) if (v.until < now) limits.delete(k);
        const rate = limits.get(ip) || { until: now + 60000, n: 0 };
        limits.set(ip, rate);
        if (++rate.n > 15 || pending >= 2)
          fail(429, "Vui lòng thử lại sau một phút.");
        const email = String(data.email || "")
          .trim()
          .toLowerCase();
        if (
          email.length > 254 ||
          !/^\S+@[^\s@]+\.[^\s@]+$/.test(email) ||
          email.split("@").length !== 2
        )
          fail(400, "Email không hợp lệ.");
        const register = key === "api/register",
          row = stmt("SELECT id,salt,verifier FROM users WHERE email=?").get(
            email,
          );
        if (register && row) fail(409, "Email đã đăng ký. Hãy đăng nhập.");
        const phrase = register
          ? Array.from(
              { length: 6 },
              () => wordlist[randomInt(wordlist.length)],
            ).join(" ")
          : String(data.phrase || "")
              .trim()
              .toLowerCase()
              .replace(/\s+/g, " ");
        if (!/^[a-z]+( [a-z]+){5}$/.test(phrase))
          fail(400, "Nhập đủ sáu từ theo đúng thứ tự.");
        const salt = row?.salt || randomBytes(16).toString("hex");
        pending++;
        let verifier;
        try {
          verifier = await derive(phrase, salt);
        } finally {
          pending--;
        }
        if (register) {
          const result = stmt(
            "INSERT OR IGNORE INTO users(email,salt,verifier,state) VALUES (?,?,?,?)",
          ).run(
            email,
            salt,
            verifier.toString("hex"),
            JSON.stringify({
              createdAt: now,
              watch: [],
              account: { cash: 100000, positions: {}, history: [] },
              version: 0,
            }),
          );
          if (!result.changes) fail(409, "Email đã đăng ký.");
          return send({ phrase });
        }
        if (
          !row ||
          !timingSafeEqual(Buffer.from(row.verifier, "hex"), verifier)
        )
          fail(401, "Email hoặc sáu từ không đúng.");
        const token = randomBytes(32).toString("hex");
        stmt("DELETE FROM sessions WHERE expires<=?").run(now);
        stmt("INSERT INTO sessions VALUES (?,?,?)").run(
          hash(token),
          row.id,
          now + 12 * 3600000,
        );
        return send({ token, ...view(current(token)) });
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
      if (key !== "api/profile" && !symbols.has(id))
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
      } else if (key === "api/trade") {
        const feed = quotes(),
          old = state.account.positions[id];
        const legacy = !!old?.size && !old.perp;
        if (
          legacy &&
          (old.size * data.sign >= 0 || data.qty > Math.abs(old.size))
        )
          fail(400, "Vị thế IEX cũ chỉ được giảm hoặc đóng.");
        if (!legacy && (!perpIds.includes(id) || data.product !== "xyz"))
          fail(400, "Hãy chọn hợp đồng XYZ và xem lại lệnh.");
        if (legacy && data.product === "xyz")
          fail(409, "Vui lòng tải lại vị thế cũ.");
        const q = legacy ? feed?.quotes?.[id] : feed?.perps?.[id];
        const age = Date.now() - Date.parse(q?.time);
        if (
          !(Date.now() - feed?.updated < 5000) ||
          (legacy
            ? feed.status !== "online" ||
              !(age >= -3000 && age <= 60000 && q.p > 0)
            : !freshPerp(q))
        )
          fail(409, "Chưa có báo giá mới. Vui lòng thử lại.");
        const price = legacy ? q.p : execution(q, data.sign);
        let pnl = 0;
        for (const [ticker, pos] of Object.entries(state.account.positions)) {
          if (!pos.size) continue;
          const px = (pos.perp ? feed.perps : feed.quotes)?.[ticker]?.p;
          if (!(px > 0)) fail(409, "Chưa đủ giá để định giá tài khoản.");
          pnl += (px - pos.avg) * pos.size;
        }
        try {
          state.account = trade(
            state.account,
            id,
            data.sign,
            data.qty,
            price,
            Math.min(0, pnl + (q.p - price) * data.qty * data.sign),
            data.leverage ?? 1,
            !legacy,
          );
          const pos = state.account.positions[id];
          if (pos.perp && (q.p - liquidation(pos)) * pos.size <= 0)
            throw Error(
              "Giá đánh dấu đã chạm ngưỡng thanh lý. Hãy giảm đòn bẩy.",
            );
        } catch (e) {
          fail(400, e.message);
        }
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
    settlePerps(quotes) {
      if (!Object.keys(quotes).length) return;
      for (const row of stmt(
        `SELECT id,state FROM users WHERE json_extract(state,'$.account.positions') LIKE '%"perp":true%'`,
      ).all()) {
        const state = JSON.parse(row.state);
        const next = settle(state.account, quotes);
        if (next === state.account) continue;
        state.account = next;
        state.version++;
        stmt("UPDATE users SET state=? WHERE id=? AND state=?").run(
          JSON.stringify(state),
          row.id,
          row.state,
        );
      }
    },
    current,
    handle,
    close: () => db.close(),
    mailState(uid, symbol, day) {
      const row = stmt(
        "SELECT status,updated FROM report_mail WHERE uid=? AND symbol=? AND day=?",
      ).get(uid, symbol, day);
      return row?.status === "sending" && row.updated < Date.now() - 120000
        ? "failed"
        : row?.status;
    },
    claimMail(uid, symbol, day) {
      return stmt(`INSERT INTO report_mail VALUES(?,?,?,'sending',?)
        ON CONFLICT(uid,symbol,day) DO UPDATE SET status='sending',updated=excluded.updated
        WHERE status='failed' OR (status='sending' AND updated < excluded.updated-120000)`).run(
        uid,
        symbol,
        day,
        Date.now(),
      ).changes;
    },
    finishMail(uid, symbol, day, status) {
      stmt(
        "UPDATE report_mail SET status=?,updated=? WHERE uid=? AND symbol=? AND day=?",
      ).run(status, Date.now(), uid, symbol, day);
    },
    remember: (uid, symbol, day) =>
      stmt("INSERT OR IGNORE INTO reports VALUES(?,?,?)").run(uid, symbol, day),
    latest: (uid, symbol) =>
      stmt(
        "SELECT day FROM reports WHERE uid=? AND symbol=? ORDER BY day DESC LIMIT 1",
      ).get(uid, symbol)?.day,
  };
}
module.exports = { createAccounts };
