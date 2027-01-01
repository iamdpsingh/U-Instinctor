# API Guidelines (Control Plane REST + Local IPC)

Applies to `apps/control-plane` (Fastify 5 + Zod) and `apps/edge-agent` local IPC.

## 1. Resources & URLs

- Versioned prefix: `/v1/...`. Plural nouns, kebab-case: `/v1/workspaces/{workspace_id}/shadow-patches`.
- Tenancy is derived from the **authenticated principal**, never trusted from the body. Path IDs are validated against the principal's tenant (403 → returned as 404 to avoid enumeration).
- Actions that are not CRUD use sub-resources: `POST /v1/shadow-patches/{id}/apply`.

## 2. Methods & idempotency

| Method | Semantics | Idempotency |
| :--- | :--- | :--- |
| GET | Read | Safe |
| POST | Create / action | **Requires `Idempotency-Key` header** (16–128 chars); replays return the original response for 24 h |
| PUT | Full replace | Idempotent |
| PATCH | JSON Merge Patch | Use `If-Match` ETag |
| DELETE | Soft delete or crypto-shred request | Idempotent |

## 3. Status codes

`200` OK · `201` Created (+`Location`) · `202` Accepted (async saga; returns `correlation_id`) · `204` No Content · `400` validation · `401` unauthenticated · `403` forbidden (policy) · `404` not found / not yours · `409` conflict (HEAD moved, idempotency mismatch) · `412` precondition failed · `422` semantically invalid · `429` rate/budget limited (+`Retry-After`) · `451` blocked by residency/legal · `500` internal · `503` dependency down (fail-closed).

## 4. Error envelope (RFC 9457 Problem Details)

```json
{
  "type": "https://u-instinctor.dev/problems/budget-exceeded",
  "title": "Workspace daily budget exceeded",
  "status": 429,
  "code": "WORKSPACE_DAILY_CAP_EXCEEDED",
  "detail": "Frontier egress blocked; downgraded to local triage.",
  "correlation_id": "0194b1c0-...",
  "policy_reason": "budget_cap"
}
```

Never include secrets, stack traces, SQL, or other tenants' identifiers.

## 5. Pagination, filtering, sorting

Cursor-based: `?limit=50&cursor=<opaque>` → `{ "data": [...], "next_cursor": "..." }`. Max `limit=200`. Filters as explicit query params (`?pack=dev-daemon&tier=T1`). Sort: `?sort=-created_at`.

## 6. Versioning & evolution

- Additive changes only within `/v1`. Breaking change ⇒ `/v2` + deprecation headers (`Deprecation`, `Sunset`) for ≥ 6 months.
- Request/response schemas generated from `schemas/` → Zod; OpenAPI 3.1 emitted from Zod in CI and diffed for breaking changes.

## 7. Security

- AuthN: OIDC bearer (console), mTLS or device-flow token (edge), HMAC-signed webhooks (Ops ingest) with timestamp tolerance ≤ 5 min and replay cache.
- AuthZ: RBAC (Constitution §1.7) evaluated server-side; T2/T3 actions additionally via OPA.
- Rate limits per workspace and tenant; budget limits return `429` with `code`.
- All handlers open a tenancy-scoped DB transaction (`SET LOCAL app.tenant_id/app.org_id`).

## 8. Observability

Every request: W3C `traceparent` propagated; response header `X-Correlation-Id`; OTel span with `uinst.tenant_id`, `uinst.workspace_id`, `uinst.pack`. Never log bodies at INFO.

## 9. Local IPC specifics

UDS `~/.uinst/run/edge.sock` (`0600`) / named pipe `\\.\pipe\uinst-edge-<sid>`; header `X-UInst-Token` (per-boot 256-bit); same error envelope; SSE `GET /v1/stream/hud` with heartbeat every 15 s.
