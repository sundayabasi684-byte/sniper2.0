# Trade audit log

The bot writes append-only newline-delimited JSON events to
`data/audit.ndjson` by default. This avoids adding a database dependency and
works with the repository's Node.js 20 minimum. Set `AUDIT_LOG_PATH` to a file
on persistent storage in deployments; for
Railway, mount a volume and point this variable at a file on that volume.
Without persistent storage, the audit file can be lost when the service is
re-deployed.

The log records candidate screening results and each filter result, state
transitions, watchlist and migration decisions, Telegram commands, paper-trade
opens/closes, and live buy/sell attempts, confirmations, transaction fees,
token balance deltas, and failures. Events are appended locally and do not
alter trade decisions. Telegram notifications remain limited to existing
actionable alerts. Use `/audit` for the latest events or `/audit <mint>` to
inspect a token's history.

Recorded action labels include `migration_detected`, `migration_queued`,
`migration_checks_completed`, `screening_result`, `screening_failed`,
`mint_state_changed`, `watchlist_added`, `watchlist_triggered`,
`pre_buy_check`, `buy_request_queued`, `buy_attempt`, `swap_attempt`,
`swap_attempt_failed`, `buy_confirmed`, `buy_failed`, `sell_attempt`,
`sell_confirmed`, `sell_failed`, `trade_closed`, `paper_trade_opened`,
`paper_trade_closed`, `telegram_command`, and `telegram_callback`. Additional
labels record retries, skipped/blocked decisions, transaction details, and
rent-reclaim outcomes.

The log is operational history, not a tamper-proof financial ledger. Back up
the volume if long-term retention matters. This log does not restore active
positions after a process restart. Audit write failures are reported in the
service logs and, for bot events, Telegram. Configured secrets and common
credential query parameters are redacted before event data is written.
