const projectRoot = require("../paths");
const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { createInterface } = require("node:readline");
const jobs = new Map();
const { deliver } = require("./report-mail");
let active;
module.exports = function riskJobs(req, res, key, symbols, user, accounts) {
  const uid = user.id;
  const send = (code, data) => res.writeHead(code).end(JSON.stringify(data));
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    if (key.startsWith("risk/jobs/latest/")) {
      const ticker = key.slice("risk/jobs/latest/".length);
      if (!symbols.includes(ticker)) return send(400, {});
      const fs = require("node:fs"),
        path = require("node:path"),
        root = path.join(projectRoot, ".risk-cache");
      try {
        const date = accounts.latest(uid, ticker);
        if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
          const file = path.join(root, date, ticker + ".json");
          if (!fs.existsSync(file)) return send(200, { report: null });
          const report = JSON.parse(fs.readFileSync(file, "utf8"));
          if (report.analysis_model !== "openai/gpt-oss-120b")
            delete report.analysis;
          return send(200, {
            report,
            mail: accounts.mailState(uid, ticker, date),
          });
        }
      } catch {}
      return send(200, { report: null });
    }
    const job = jobs.get(key.slice("risk/jobs/".length));
    return job?.uid === uid
      ? send(200, job)
      : send(404, { message: "Phiên xử lý không còn trên máy chủ." });
  }
  const symbol = key.split("/")[2];
  if (
    req.method !== "POST" ||
    !symbols.includes(symbol) ||
    key !== "risk/jobs/" + symbol
  )
    return send(400, { message: "Yêu cầu không hợp lệ." });
  if (active)
    return active.uid === uid && active.symbol === symbol
      ? send(202, active)
      : send(409, { message: "Máy chủ đang phân tích " + active.symbol });
  const job = (active = {
    id: randomUUID(),
    symbol,
    uid,
    message: "Đang xác định phiên đã đóng cửa…",
    done: false,
  });
  jobs.set(job.id, job);
  const child = spawn(
    process.env.NEVA_PYTHON || "python",
    ["-B", "-u", "AI_MODEL/eod.py", symbol],
    {
      cwd: projectRoot,
      windowsHide: true,
      timeout: 900000,
      stdio: ["ignore", "pipe", "ignore"],
    },
  );
  createInterface({ input: child.stdout }).on("line", (line) => {
    if (line.startsWith("NEVA ")) Object.assign(job, JSON.parse(line.slice(5)));
  });
  child.on("error", () => (job.message = "Không khởi động được Python."));
  child.on("close", async (code) => {
    try {
      if (code !== 0)
        job.message =
          "Phân tích bị gián đoạn. Kiểm tra Python và các thư viện EOD.";
      if (code === 0 && job.report?.summary?.symbol === symbol) {
        accounts.remember(uid, symbol, job.report.summary.day);
        if (job.report.analysis?.trim()) {
          job.message = "Đang gửi báo cáo qua email…";
          job.mail = await deliver(accounts, user, job.report);
          job.message = "Đã hoàn tất phân tích.";
        }
      }
    } catch {
      job.message = "Không lưu được kết quả hoặc trạng thái gửi email.";
      job.mail = "failed";
    } finally {
      job.done = true;
      active = null;
      setTimeout(() => jobs.delete(job.id), 3600000).unref();
    }
  });
  send(202, job);
};
