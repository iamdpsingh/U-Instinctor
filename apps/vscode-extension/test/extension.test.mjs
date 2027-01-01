import assert from "node:assert/strict";
import http from "node:http";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  activate,
  PULSE_STATUS,
  renderPorscheReflexHud,
  UInstIpcClient,
} from "../src/extension.mjs";

test("IPC client authenticates over Unix Domain Socket using 0600 X-UInst-Token and rejects unauthorized calls", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "uinst-ipc-test-"));
  const socketPath = path.join(dir, "uinst.sock");
  const tokenPath = path.join(dir, "ipc.token");
  writeFileSync(tokenPath, "test-256bit-token-xyz\n", { mode: 0o600 });

  const server = http.createServer((req, res) => {
    if (req.headers["x-uinst-token"] !== "test-256bit-token-xyz") {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "unauthorized" }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", mode: "local" }));
  });

  await new Promise((r) => server.listen(socketPath, r));
  try {
    const client = new UInstIpcClient({ socketPath, tokenPath });
    const ok = await client.health();
    assert.equal(ok.statusCode, 200);
    assert.equal(ok.data.status, "ok");

    const bad = new UInstIpcClient({ socketPath, token: "wrong-token" });
    await assert.rejects(() => bad.health(), /401/);
  } finally {
    await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Porsche Reflex HUD honors DESIGN.md tokens, tabular-nums, 120ms motion, XSS escaping, and keyboard actions", () => {
  const html = renderPorscheReflexHud({
    rootCauseLines: ["Null deref in calc.mjs:1 <script>alert(1)</script>", "Missing guard on input b"],
    diffLines: ["- export const sum = (a, b) => a - b;", "+ export const sum = (a, b) => a + b;"],
    pulseState: "shadow_ready",
    telemetry: { model: "local-qwen-7b", latencyMs: 84, cache: "HIT_EXACT", estCostUsd: 0.0, redactedCount: 2 },
  });

  assert.ok(html.includes("#0B0D10"));
  assert.ok(html.includes("#14171D"));
  assert.ok(html.includes("#F59E0B"));
  assert.ok(html.includes("tabular-nums"));
  assert.ok(html.includes("120ms"));
  assert.ok(html.includes("prefers-reduced-motion"));
  assert.ok(html.includes('aria-live="polite"'));
  assert.ok(html.includes("[Enter] Apply"));
  assert.ok(html.includes("[P] Open PR"));
  assert.ok(html.includes("[Esc] Dismiss"));
  assert.ok(html.includes("[Z] Undo"));
  assert.ok(!html.includes("<script>alert(1)</script>"), "XSS payload must be escaped");
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
});

test("VS Code extension activates cleanly, exposes CodeLens, updates semantic pulse, and never steals focus", async () => {
  const registeredCommands = new Map();
  let lastPanelColumnArg = null;
  let applied = false;
  let undone = false;

  const statusBarItem = { text: "", color: "", tooltip: "", command: "", shown: false, show() { this.shown = true; } };
  const vscodeApi = {
    ViewColumn: { Beside: 2 },
    window: {
      createStatusBarItem: () => statusBarItem,
      createWebviewPanel: (_id, _title, showOptions) => {
        lastPanelColumnArg = showOptions;
        return { webview: { html: "" }, dispose() {} };
      },
    },
    languages: { registerCodeLensProvider: () => ({ dispose() {} }) },
    commands: {
      registerCommand: (id, fn) => {
        registeredCommands.set(id, fn);
        return { dispose() {} };
      },
    },
  };

  const context = { subscriptions: [] };
  const ext = activate(context, {
    vscodeApi,
    handlers: {
      onApply: async () => { applied = true; },
      onUndo: async () => { undone = true; },
    },
  });

  assert.equal(statusBarItem.shown, true);
  assert.equal(statusBarItem.color, PULSE_STATUS.OBSERVING.color);

  ext.setShadowCandidate({ filePath: "/repo/calc.mjs", line: 1, rootCauseLines: ["Bug", "Fix"] });
  assert.equal(statusBarItem.color, PULSE_STATUS.SHADOW_READY.color);

  const lenses = ext.codeLensProvider.provideCodeLenses({ fileName: "/repo/calc.mjs" });
  assert.equal(lenses.length, 2);

  registeredCommands.get("uinst.openReflexHud")();
  assert.equal(lastPanelColumnArg.preserveFocus, true, "HUD must NEVER steal cursor focus");

  await registeredCommands.get("uinst.applyShadowPatch")();
  assert.equal(applied, true);
  await registeredCommands.get("uinst.undoLastPatch")();
  assert.equal(undone, true);
});
