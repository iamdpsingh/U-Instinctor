# DESIGN.md — Porsche Cockpit Design System (Constitution §10)

> Engine first, cockpit last. UI work starts in Phase 4 (console) / Phase 2 (HUD, VS Code). These tokens are binding when it does.

## Principles

1. **Zero decorative clutter** — every pixel conveys state or affords an action.
2. **Sub-150 ms responsiveness** — optimistic UI only for reversible actions.
3. **Driver control over autonomy** — autonomy dial, kill switch, and Undo always reachable by keyboard.
4. **Trust through transparency** — every AI output shows root cause (2 lines), exact diff, model, latency, cache, cost, redacted count.
5. **Never steal focus** while the user is typing.

## Tokens

| Token | Dark | Light |
| :--- | :--- | :--- |
| `color.bg.canvas` (Deep Carbon) | `#0B0D10` | `#F8F9FA` |
| `color.bg.surface` (Graphite) | `#14171D` | `#FFFFFF` |
| `color.border.hairline` (1px) | `#232833` | `#E2E6EC` |
| `color.accent.pulse` | `#3B82F6` | `#60A5FA` |
| `color.status.ok` (Emerald) | `#10B981` | `#10B981` |
| `color.status.warn` (Amber) | `#F59E0B` | `#F59E0B` |
| `color.status.danger` (Crimson) | `#EF4444` | `#EF4444` |

Status colors are **semantic only** (observing / shadow-ready / circuit-tripped) — never decorative.

- **Type:** `Inter` / `Geist Sans`; numerics use `font-variant-numeric: tabular-nums`. Code, hashes, diffs: `JetBrains Mono` / `Geist Mono`.
- **Motion:** ≤ 120 ms ease-out cubic; no springs/bounce; honor `prefers-reduced-motion`.
- **Performance:** console TTI < 1.5 s; CLS < 0.05; virtualize tables > 1k rows (TanStack Virtual).
- **Accessibility:** WCAG 2.2 AA in both themes; 100 % keyboard flows for HUD, T3 approvals, audit; ARIA live regions for streaming results; visible focus rings (2 px `accent.pulse`).

## Surfaces

1. **Reflex HUD** (`Cmd/Ctrl+Shift+U`): Root cause → diff/answer → action bar `[Enter] Apply · [P] Open PR · [Esc] Dismiss · [Z] Undo` → telemetry footer.
2. **CLI `uinst`:** high-contrast ANSI, no ASCII art, `--json` on every command for scripting.
3. **VS Code:** CodeLens, ghost-diff decorations, status pulse (Emerald/Amber/Crimson).
4. **Console:** Live Reflex Pulse · Autonomy Dial + Global Kill Switch · FinOps & Margin Cockpit · T3 Approval Inbox · Audit Replay Timeline.

Reference systems for inspiration (via the installed `awesome-design-md` skill): Linear, Vercel, Raycast — precision-dark developer tooling. Copy principles, not branding.
