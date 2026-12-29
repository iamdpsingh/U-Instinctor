# Rule 05 — Porsche Cockpit UI, CLI & DX Standards

Derived from installed `make-interfaces-feel-better`, `awesome-design-md`, and `ui-animation` skills + `DESIGN.md` (Constitution §10).

1. **Engine First, Cockpit Last:** Zero decorative chrome, zero bouncy spring animations, zero unsolicited modals or focus theft while the developer is typing.
2. **Design Tokens:** Use exact `DESIGN.md` tokens (`#0B0D10` Deep Carbon / `#F8F9FA` light canvas, `#14171D` / `#FFFFFF` surface, `1px` hairline borders, `#3B82F6` pulse accent). Reserve Emerald/Amber/Crimson strictly for semantic system states.
3. **Precision Numerics & Typography:** Apply `font-variant-numeric: tabular-nums` on every latency, cost, token counter, and table column so live telemetry never jitters horizontally. Use monospace (`JetBrains Mono` / `Geist Mono`) for diffs, hashes, and CLI output.
4. **Trust & Reversibility Strip:** Every surfaced AI output (HUD, VS Code, T3 Approval Card) MUST show: (a) 2-line root cause, (b) exact inline diff/command, (c) keyboard action bar (`[Enter] Apply · [P] Open PR · [Esc] Dismiss · [Z] Undo`), and (d) telemetry strip (`Model · Latency · Cache · Cost · Redacted Count`).
5. **Performance & Accessibility:** Transitions `<= 120ms` ease-out cubic respecting `prefers-reduced-motion`; virtualize tables `> 1,000` rows; Console TTI `< 1.5s`, CLS `< 0.05`; WCAG 2.2 AA contrast and 100% keyboard operability.
