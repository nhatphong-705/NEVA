const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Readable } = require("node:stream");
const { createAccounts } = require("../server/accounts/accounts");
const { deliver } = require("../server/risk/report-mail");

test("Only complete reports go to each account once per session, with retry on failure", async (t) => {
  const db = createAccounts(":memory:");
  t.after(() => db.close());
  const users = [];
  for (const email of ["first@example.org", "second@example.org"]) {
    const request = Object.assign(Readable.from([JSON.stringify({ email })]), {
      method: "POST",
      headers: { "content-type": "application/json" },
      socket: { remoteAddress: "local" },
    });
    await db.handle(
      request,
      {
        end(body) {
          assert.ok(JSON.parse(body).phrase);
        },
      },
      "api/register",
      null,
    );
    users.push({ email, id: users.length + 1 });
  }
  const report = {
    summary: { symbol: "MSFT", day: "2026-12-15" },
    analysis: "Phân tích",
    points: [{ alert: true }],
  };
  const recipients = [];
  const send = async (email) => recipients.push(email);
  const run = (user, fn = send) => deliver(db, user, report, fn);
  const [a, b] = users;
  process.env.SMTP_HOST = "";
  assert.equal(await run(a), "unconfigured");
  Object.assign(process.env, {
    SMTP_HOST: "localhost",
    SMTP_USER: "test",
    SMTP_PASSWORD: "test",
    NEVA_REPORT_TO: "ignored@example.org",
  });
  await deliver(db, a, { ...report, analysis: "" }, send);
  assert.equal(
    await run(a, async () => {
      throw Error("offline");
    }),
    "failed",
  );
  assert.deepEqual(await Promise.all([run(a), run(a)]), ["sent", "sending"]);
  assert.equal(await run(a), "sent");
  assert.equal(await run(b), "sent");
  report.summary.day = "2026-12-16";
  assert.equal(await run(a), "sent");
  assert.deepEqual(recipients, [a.email, b.email, a.email]);
  // Exercise job completion without running Databento, Groq or a real mailer.
  const { EventEmitter, once } = require("node:events");
  const { PassThrough } = require("node:stream");
  const child = new EventEmitter();
  child.stdout = new PassThrough();
  t.mock.method(require("node:child_process"), "spawn", () => child);
  t.mock.method(
    require("../server/risk/report-mail"),
    "deliver",
    (store, user, result) => deliver(store, user, result, send),
  );
  const route = require("../server/risk/risk-jobs");
  function request(method, key, user) {
    let response;
    route(
      { method },
      {
        setHeader() {},
        writeHead(status) {
          return {
            end(body) {
              response = { status, ...JSON.parse(body) };
            },
          };
        },
      },
      "risk/jobs/" + key,
      ["MSFT"],
      user,
      db,
    );
    return response;
  }
  const job = request("POST", "MSFT", b);
  assert.equal(job.status, 202);
  assert.equal(request("GET", job.id, a).status, 404);
  const finished = once(child.stdout, "end");
  child.stdout.write(
    "NEVA " + JSON.stringify({ report: { ...report, analysis: "" } }) + "\n",
  );
  child.stdout.end("NEVA " + JSON.stringify({ report }) + "\n");
  await finished;
  assert.equal(recipients.length, 3);
  child.emit("close", 0);
  await new Promise((resolve) => setImmediate(resolve));
  const result = request("GET", job.id, b);
  assert.equal(result.done, true);
  assert.equal(result.mail, "sent");
  assert.equal(recipients[3], b.email);
  assert.equal(db.latest(b.id, "MSFT"), report.summary.day);
  assert.equal(request("GET", job.id, b).mail, "sent");
  assert.equal(recipients.length, 4);
});
