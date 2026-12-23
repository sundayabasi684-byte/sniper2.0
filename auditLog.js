"use strict";

const fs = require("fs");
const path = require("path");

function sanitizeString(value) {
  let sanitized = value;
  const secrets = Object.entries(process.env)
    .filter(([name, secret]) =>
      /(?:KEY|TOKEN|SECRET|PASSWORD|PRIVATE|RPC_URL|DATABASE_URL)/i.test(name)
      && typeof secret === "string"
      && secret.length >= 8
    )
    .map(([, secret]) => secret);

  for (const secret of secrets) {
    sanitized = sanitized.split(secret).join("[REDACTED]");
  }
  return sanitized.replace(
    /([?&](?:api[-_]?key|token|secret|password)=)[^&\s]+/gi,
    "$1[REDACTED]"
  );
}

function sanitize(value) {
  if (typeof value === "string") return sanitizeString(value);
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      sanitize(item),
    ]));
  }
  return value;
}

function createAuditLog(filePath) {
  function appendEvent(action, mint, details = {}) {
    if (typeof action !== "string" || action.length === 0) {
      throw new TypeError("Audit action must be a non-empty string");
    }

    const event = {
      timestamp: new Date().toISOString(),
      action,
      mint: mint ? sanitizeString(mint) : null,
      details: sanitize(details),
    };

    fs.mkdirSync(path.dirname(filePath), { recursive: true, mode: 0o700 });
    fs.appendFileSync(filePath, JSON.stringify(event) + "\n", {
      encoding: "utf8",
      mode: 0o600,
    });
    return event;
  }

  function getRecentEvents({ mint, limit = 20 } = {}) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new RangeError("Audit event limit must be between 1 and 100");
    }
    if (!fs.existsSync(filePath)) return [];

    const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
    const events = [];
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i]) continue;
      let event;
      try {
        event = JSON.parse(lines[i]);
      } catch (error) {
        throw new Error("Invalid audit record on line " + (i + 1) + ": " + error.message);
      }
      if (!mint || event.mint === mint) events.push(event);
    }

    return events.slice(-limit).reverse();
  }

  return { appendEvent, getRecentEvents };
}

const defaultLog = createAuditLog(
  process.env.AUDIT_LOG_PATH || path.join(__dirname, "data", "audit.ndjson")
);

module.exports = { ...defaultLog, createAuditLog };
