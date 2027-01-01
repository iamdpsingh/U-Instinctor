import { randomBytes } from "node:crypto";

export const PORSCHE_TOKENS = Object.freeze({
  dark: {
    bgCanvas: "#0B0D10",
    bgSurface: "#14171D",
    borderHairline: "#232833",
    accentPulse: "#3B82F6",
    statusOk: "#10B981",
    statusWarn: "#F59E0B",
    statusDanger: "#EF4444",
    textPrimary: "#F3F4F6",
    textMuted: "#9CA3AF",
  },
  light: {
    bgCanvas: "#F8F9FA",
    bgSurface: "#FFFFFF",
    borderHairline: "#E2E6EC",
    accentPulse: "#60A5FA",
    statusOk: "#10B981",
    statusWarn: "#F59E0B",
    statusDanger: "#EF4444",
    textPrimary: "#111827",
    textMuted: "#4B5563",
  },
});

export function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function pulseColorForState(pulseState) {
  if (pulseState === "circuit_tripped") return PORSCHE_TOKENS.dark.statusDanger;
  if (pulseState === "shadow_ready") return PORSCHE_TOKENS.dark.statusWarn;
  return PORSCHE_TOKENS.dark.statusOk;
}

/**
 * Renders the Zero-Chrome Porsche Reflex HUD (DESIGN.md / Constitution §10):
 * 2-line Root Cause -> Inline Diff -> Keyboard Action Bar -> Tabular Telemetry Footer.
 */
export function renderPorscheReflexHud({
  rootCauseLines = ["No active failure", "Observing local workspace cleanly"],
  diffLines = [],
  pulseState = "observing",
  telemetry = {},
  cspNonce = randomBytes(12).toString("hex"),
} = {}) {
  const pulseColor = pulseColorForState(pulseState);
  const rc1 = escapeHtml(rootCauseLines[0] ?? "");
  const rc2 = escapeHtml(rootCauseLines[1] ?? "");

  const diffHtml = diffLines
    .map((line) => {
      const cls = line.startsWith("+") ? "add" : line.startsWith("-") ? "del" : "ctx";
      return `<div class="diff-line ${cls}">${escapeHtml(line)}</div>`;
    })
    .join("");

  const model = escapeHtml(telemetry.model ?? "local-slm");
  const latencyMs = Number(telemetry.latencyMs ?? 0);
  const cacheStatus = escapeHtml(telemetry.cache ?? "MISS");
  const estCostUsd = Number(telemetry.estCostUsd ?? 0).toFixed(4);
  const redactedCount = Number(telemetry.redactedCount ?? 0);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${cspNonce}';" />
  <title>U-Instinctor Reflex HUD</title>
  <style nonce="${cspNonce}">
    :root {
      --bg: ${PORSCHE_TOKENS.dark.bgCanvas};
      --surface: ${PORSCHE_TOKENS.dark.bgSurface};
      --border: ${PORSCHE_TOKENS.dark.borderHairline};
      --accent: ${PORSCHE_TOKENS.dark.accentPulse};
      --text: ${PORSCHE_TOKENS.dark.textPrimary};
      --muted: ${PORSCHE_TOKENS.dark.textMuted};
    }
    @media (prefers-color-scheme: light) {
      :root {
        --bg: ${PORSCHE_TOKENS.light.bgCanvas};
        --surface: ${PORSCHE_TOKENS.light.bgSurface};
        --border: ${PORSCHE_TOKENS.light.borderHairline};
        --accent: ${PORSCHE_TOKENS.light.accentPulse};
        --text: ${PORSCHE_TOKENS.light.textPrimary};
        --muted: ${PORSCHE_TOKENS.light.textMuted};
      }
    }
    body { margin: 0; padding: 12px; background: var(--bg); color: var(--text); font-family: Inter, "Geist Sans", system-ui, sans-serif; font-size: 13px; }
    .hud { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; overflow: hidden; transition: opacity 120ms cubic-bezier(0.22, 1, 0.36, 1); }
    @media (prefers-reduced-motion: reduce) { .hud { transition: none; } }
    .header { display: flex; gap: 10px; padding: 10px 12px; border-bottom: 1px solid var(--border); align-items: flex-start; }
    .pulse { width: 8px; height: 8px; border-radius: 999px; background: ${pulseColor}; margin-top: 5px; flex: none; }
    .rc-primary { font-weight: 600; line-height: 1.35; }
    .rc-secondary { color: var(--muted); line-height: 1.35; margin-top: 2px; }
    .diff { font-family: "JetBrains Mono", "Geist Mono", monospace; font-size: 12px; padding: 8px 12px; border-bottom: 1px solid var(--border); white-space: pre; overflow-x: auto; }
    .diff-line.add { color: #10B981; }
    .diff-line.del { color: #EF4444; }
    .actions { display: flex; gap: 12px; padding: 8px 12px; border-bottom: 1px solid var(--border); }
    .actions button { background: transparent; color: var(--text); border: 1px solid var(--border); border-radius: 4px; padding: 4px 8px; cursor: pointer; font-size: 12px; }
    .actions button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .footer { display: flex; gap: 14px; padding: 7px 12px; color: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
  </style>
</head>
<body>
  <main class="hud" role="region" aria-label="U-Instinctor Reflex HUD" aria-live="polite">
    <section class="header">
      <span class="pulse" aria-label="Status ${escapeHtml(pulseState)}"></span>
      <div>
        <div class="rc-primary">${rc1}</div>
        <div class="rc-secondary">${rc2}</div>
      </div>
    </section>
    <section class="diff" aria-label="Proposed Shadow Diff">${diffHtml}</section>
    <nav class="actions" aria-label="Reflex Actions">
      <button type="button" data-action="apply">[Enter] Apply</button>
      <button type="button" data-action="openPr">[P] Open PR</button>
      <button type="button" data-action="dismiss">[Esc] Dismiss</button>
      <button type="button" data-action="undo">[Z] Undo</button>
    </nav>
    <footer class="footer">
      <span>Model: ${model}</span>
      <span>Latency: ${latencyMs} ms</span>
      <span>Cache: ${cacheStatus}</span>
      <span>Est. Cost: $${estCostUsd}</span>
      <span>Redacted: ${redactedCount}</span>
    </footer>
  </main>
</body>
</html>`;
}
