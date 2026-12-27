# HazriBook Secure MCP Server (`mcp-server`)

A **zero-leak, read-only-by-default** stdio MCP server so **Gemini CLI / Antigravity / Claude Desktop** can safely read and explain everything inside your HazriBook account.

## Security Guarantees (Full Tight)
- **No secrets in repo or frontend bundle:** Credentials come strictly from local environment variables (`HAZRIBOOK_ACCESS_TOKEN` or `HAZRIBOOK_IDENTIFIER` + `HAZRIBOOK_PASSWORD`).
- **HTTPS + SSRF protection:** Remote HTTP URLs, private RFC1918 networks, and cloud metadata IPs (`169.254.*`) are hard-blocked (only `localhost` / `127.0.0.1` allows HTTP for local dev).
- **Recursive secret scrubbing:** Every outgoing payload & error message strips `access_token`, `refresh_token`, `password`, `password_hash`, `app_pin_hash`, `code_hash`, `recovery_code`, `authorization`, and `Bearer ...` strings.
- **Read-only by default:** Write tools (`hazribook_mark_attendance`, `hazribook_record_transaction`) stay **completely disabled** unless you explicitly set `HAZRIBOOK_MCP_ALLOW_WRITES=true`.
- **Rate limit + Timeout:** In-memory limit (`30 calls/min`, configurable) + `15s` request timeout.
- **Zero disk cache:** Tokens stay strictly in process memory only and are never written to disk or printed.
- **Zero supply-chain bloat:** Uses only Node.js built-ins + `zod`.

## Build
```bash
npx tsc -p mcp-server/tsconfig.json
```

## Connect to Gemini CLI (`~/.gemini/settings.json`) or Antigravity (`mcp_config.json`)
> Replace placeholder values **locally on your machine only** — never commit real credentials to Git!

```json
{
  "mcpServers": {
    "hazribook": {
      "command": "node",
      "args": ["F:/Client Apps/Hazibook-pop/mcp-server/dist/index.js"],
      "env": {
        "HAZRIBOOK_API_URL": "https://hazribook-app.vercel.app",
        "HAZRIBOOK_IDENTIFIER": "<YOUR_10_DIGIT_MOBILE>",
        "HAZRIBOOK_PASSWORD": "<YOUR_PASSWORD>",
        "HAZRIBOOK_MCP_ALLOW_WRITES": "false"
      }
    }
  }
}
```

## Available Tools (10 Read-Only + 2 Opt-In Write)
- `hazribook_list_sites` — All construction sites & worker counts
- `hazribook_overview` — Today's hazri, pending count, wages, Dena hai, month paid, top due
- `hazribook_list_workers` — Searchable/filterable worker directory & live balances
- `hazribook_get_attendance` — Daily attendance sheet for any site & date
- `hazribook_get_transactions` — Filtered ledger (hides reversed entries by default)
- `hazribook_worker_statement` — Full monthly statement for one worker (DD-MM-YYYY, clean)
- `hazribook_site_summary` — Monthly site payroll summary
- `hazribook_monthly_overview` — 12-month wages vs paid-out comparison
- `hazribook_outstanding` — Complete Dena hai / Lena hai report
- `hazribook_settlement_preview` — Fast batched settlement preview (excludes reversals)
- *(Opt-in only)* `hazribook_mark_attendance`
- *(Opt-in only)* `hazribook_record_transaction`
