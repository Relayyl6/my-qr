# Skill Feedback

Read this when the user says the DynamicQR skill gave wrong guidance or is missing something.

1. **Confirm against the live contract first.** Fetch `https://my-qr-sandy.vercel.app/docs/llms.txt`, `GET /api/v1/openapi.json`, and MCP `tools/list`. If the live API disagrees with this skill, the live API wins — proceed with it and tell the user the skill is stale.
2. **Capture specifics:** what the skill said, what actually happened, the endpoint or tool, the error `code`, and the `request_id` (never the API key).
3. **Report it:** ask the user to send the details via the in-app Contact page (`/contact`) or open an issue on the project repository.
4. **If you maintain this repo,** fix `skills/dynamicqr/SKILL.md` (and references) in the same change, bump `metadata.version`, and keep it consistent with `app/docs/llms.txt/route.ts`, `lib/api/v1/openapi.ts`, and `app/api/mcp/route.ts`.
