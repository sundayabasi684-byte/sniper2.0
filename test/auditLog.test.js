"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { createAuditLog } = require("../auditLog");

test("audit events persist and can be queried newest-first by mint", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sniper-audit-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const audit = createAuditLog(path.join(dir, "nested", "events.ndjson"));

  audit.appendEvent("screening_result", "mint-a", { score: 5 });
  audit.appendEvent("buy_confirmed", "mint-b", { signature: "sig-b" });
  audit.appendEvent("buy_failed", "mint-a", { reason: "timeout" });

  assert.deepEqual(
    createAuditLog(path.join(dir, "nested", "events.ndjson"))
      .getRecentEvents({ mint: "mint-a", limit: 1 }).map((event) => event.action),
    ["buy_failed"]
  );
  assert.equal(audit.getRecentEvents({ limit: 2 })[0].details.reason, "timeout");
});

test("audit queries report malformed records instead of hiding corruption", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sniper-audit-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const filePath = path.join(dir, "events.ndjson");
  fs.writeFileSync(filePath, '{"action":"ok"}\nnot-json\n');

  assert.throws(() => createAuditLog(filePath).getRecentEvents(), /Invalid audit record on line 2/);
});

test("audit query limits are bounded", () => {
  const audit = createAuditLog(path.join(os.tmpdir(), "unused-audit.ndjson"));
  assert.throws(() => audit.getRecentEvents({ limit: 101 }), /between 1 and 100/);
});

test("audit records redact configured secrets and credential query parameters", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sniper-audit-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const previous = process.env.AUDIT_TEST_API_KEY;
  process.env.AUDIT_TEST_API_KEY = "test-secret-value";
  t.after(() => {
    if (previous === undefined) delete process.env.AUDIT_TEST_API_KEY;
    else process.env.AUDIT_TEST_API_KEY = previous;
  });
  const audit = createAuditLog(path.join(dir, "events.ndjson"));

  audit.appendEvent("request_failed", "mint-a", {
    error: "test-secret-value",
    url: "https://rpc.example/?api-key=another-secret",
  });
  const event = audit.getRecentEvents()[0];

  assert.equal(event.details.error, "[REDACTED]");
  assert.equal(event.details.url, "https://rpc.example/?api-key=[REDACTED]");
});
