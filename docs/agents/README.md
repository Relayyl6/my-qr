# DynamicQR Agent Registry (Workstream AE)

All workspace AI actions run through the unified `ToolRegistry` (`lib/ai/tool-registry.ts`) and produce human-reviewed `Proposal` records (`components/agents/ProposalSheet.tsx`). Conversational chat sidebars are intentionally omitted.

| Agent ID | Mode | Prompt Version | Responsibility |
|---|---|---|---|
| `campaign_analyst` | Read-only + Propose | `v1` | Aggregates scan deltas, device split, and recommends route optimizations |
| `routing_composer` | Propose write | `v1` | Compiles plain-English rules into deterministic `resolveRule()` rules |
| `page_builder` | Propose write | `v1` | Generates structured `PageDocument` v2 updates from templates |
| `qr_stylist` | Propose write | `v1` | Proposes contrast-verified QR styling (`>= 4` quiet zone, `<= 20%` logo) |
| `broadcast_writer` | Propose write | `v1` | Drafts structured `EmailDocument` blocks (never dispatches automatically) |
| `bulk_importer` | Propose write | `v1` | Suggests CSV column mappings for 5 bulk import resource kinds |
| `domain_concierge` | Read-only + Propose | `v1` | Audits CNAME/TXT/SPF/DKIM/DMARC DNS records |
| `wrapped_narrator` | Read-only | `v1` | Writes deterministic Wrapped story headlines from `DailyScanRollup` |

## Safety Controls
- **Kill Switch:** Set `AGENTS_DISABLED=true` to halt all proposal generation immediately.
- **PII Scrubbing:** `maskPiiForLlm()` redacts emails, phone numbers, and API/webhook secrets before model calls.
- **Audit & Undo:** Every applied proposal writes `AuditLog` entries and preserves reversible before-snapshots.
