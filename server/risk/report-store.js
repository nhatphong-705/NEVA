function createReportStore(stmt) {
  return {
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
module.exports = { createReportStore };
