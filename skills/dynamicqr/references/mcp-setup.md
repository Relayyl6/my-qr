# DynamicQR MCP — Client Setup & Smoke Tests

Server: `https://my-qr-sandy.vercel.app/api/mcp` (Streamable HTTP JSON-RPC 2.0, protocol `2025-03-26`, backward-compatible with `2024-11-05`).

Always keep the token in an environment variable (`DYNAMICQR_API_KEY`) — never commit it.

## Antigravity

Edit `~/.gemini/config/mcp_config.json` (global) or `plugins/<plugin>/mcp_config.json` (plugin):

```json
{
  "mcpServers": {
    "dynamicqr": {
      "url": "https://my-qr-sandy.vercel.app/api/mcp",
      "headers": { "Authorization": "Bearer ${DYNAMICQR_API_KEY}" }
    }
  }
}
```

Reload the session, then verify discovered tools under **Additional Options (...) > MCP Servers**.
To install the DynamicQR skill in Antigravity, place `SKILL.md` (and `references/`) in `.agents/skills/dynamicqr/` (workspace) or `~/.gemini/config/skills/dynamicqr/` (global).

## Claude Code / generic `.mcp.json`

```json
{
  "mcpServers": {
    "dynamicqr": {
      "type": "http",
      "url": "https://my-qr-sandy.vercel.app/api/mcp",
      "headers": { "Authorization": "Bearer ${DYNAMICQR_API_KEY}" }
    }
  }
}
```

## Cursor

`.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "dynamicqr": {
      "url": "https://my-qr-sandy.vercel.app/api/mcp",
      "headers": { "Authorization": "Bearer ${env:DYNAMICQR_API_KEY}" }
    }
  }
}
```

Env-var interpolation syntax differs between clients (`${VAR}`, `${env:VAR}`). If auth fails with "Bearer token must be a valid…", the variable probably wasn't expanded — check the client's docs.

## Raw smoke test (bash)

```bash
URL=https://my-qr-sandy.vercel.app/api/mcp
H='Content-Type: application/json'

# 1. Server up?
curl -s -X POST $URL -H "$H" -d '{"jsonrpc":"2.0","id":1,"method":"initialize"}'

# 2. Tools
curl -s -X POST $URL -H "$H" -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'

# 3. Public tool (no auth)
curl -s -X POST $URL -H "$H" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"validate_url","arguments":{"url":"example.com"}}}'

# 4. Authenticated tool
curl -s -X POST $URL -H "$H" -H "Authorization: Bearer $DYNAMICQR_API_KEY" \
  -d '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"get_usage","arguments":{}}}'
```

## PowerShell

```powershell
$body = '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"get_usage","arguments":{}}}'
Invoke-RestMethod -Method Post -Uri https://my-qr-sandy.vercel.app/api/mcp `
  -ContentType 'application/json' -Headers @{ Authorization = "Bearer $env:DYNAMICQR_API_KEY" } -Body $body
```

## Tool results

Successful calls return `result.content[0].text` containing a JSON string — parse it. Errors return `error.code` (`-32001` auth, `-32003` plan link limit, `-32004` not found, `-32029` daily write cap, `-32602` bad args, `-32603` server error) with a human-readable `message`.
