import { PORSCHE_TOKENS, renderPorscheReflexHud } from "./hud-renderer.mjs";
import { UInstIpcClient } from "./ipc-client.mjs";

export { PORSCHE_TOKENS, renderPorscheReflexHud, UInstIpcClient };

export const PULSE_STATUS = Object.freeze({
  OBSERVING: { state: "observing", label: "$(pulse) UInst: Observing", color: PORSCHE_TOKENS.dark.statusOk },
  SHADOW_READY: { state: "shadow_ready", label: "$(sparkle) UInst: Shadow Ready", color: PORSCHE_TOKENS.dark.statusWarn },
  CIRCUIT_TRIPPED: { state: "circuit_tripped", label: "$(shield) UInst: Circuit Tripped", color: PORSCHE_TOKENS.dark.statusDanger },
});

/**
 * Activates the VS Code extension using an injected or native `vscode` host API.
 * Strictly never steals cursor focus while the developer is typing (`preserveFocus: true`).
 */
export function activate(context, { vscodeApi, ipcClient = new UInstIpcClient(), handlers = {} } = {}) {
  const statusBar = vscodeApi.window.createStatusBarItem("left", 100);
  const state = {
    pulse: PULSE_STATUS.OBSERVING,
    activeCandidate: null,
    panel: null,
  };

  function setPulse(nextPulse) {
    state.pulse = nextPulse;
    statusBar.text = nextPulse.label;
    statusBar.color = nextPulse.color;
    statusBar.tooltip = `U-Instinctor (${nextPulse.state}) — Cmd/Ctrl+Shift+U`;
    statusBar.command = "uinst.openReflexHud";
    statusBar.show();
  }

  function openReflexHud(candidate = state.activeCandidate) {
    const viewColumn = vscodeApi.ViewColumn?.Beside ?? 2;
    const panel = vscodeApi.window.createWebviewPanel(
      "uinstReflexHud",
      "U-Instinctor Reflex HUD",
      { viewColumn, preserveFocus: true },
      { enableScripts: false, retainContextWhenHidden: false }
    );
    panel.webview.html = renderPorscheReflexHud({
      rootCauseLines: candidate?.rootCauseLines ?? ["Workspace clean", "Press Cmd/Ctrl+Shift+U on any failure"],
      diffLines: candidate?.diffLines ?? [],
      pulseState: state.pulse.state,
      telemetry: candidate?.telemetry ?? {},
    });
    state.panel = panel;
    return panel;
  }

  function setShadowCandidate(candidate) {
    state.activeCandidate = candidate;
    setPulse(candidate ? PULSE_STATUS.SHADOW_READY : PULSE_STATUS.OBSERVING);
  }

  const codeLensProvider = {
    provideCodeLenses(document) {
      if (!state.activeCandidate || state.activeCandidate.filePath !== document.fileName) {
        return [];
      }
      return [
        {
          line: state.activeCandidate.line ?? 0,
          command: { title: "U-Instinctor: Shadow Fix Ready · [Enter] Apply", command: "uinst.applyShadowPatch" },
        },
        {
          line: state.activeCandidate.line ?? 0,
          command: { title: "Preview Diff (HUD)", command: "uinst.openReflexHud" },
        },
      ];
    },
  };

  const disposables = [
    statusBar,
    vscodeApi.languages.registerCodeLensProvider({ scheme: "file" }, codeLensProvider),
    vscodeApi.commands.registerCommand("uinst.openReflexHud", () => openReflexHud()),
    vscodeApi.commands.registerCommand("uinst.applyShadowPatch", async () => {
      if (handlers.onApply && state.activeCandidate) {
        await handlers.onApply(state.activeCandidate);
        setShadowCandidate(null);
      }
    }),
    vscodeApi.commands.registerCommand("uinst.openDraftPr", async () => {
      if (handlers.onOpenPr && state.activeCandidate) {
        await handlers.onOpenPr(state.activeCandidate);
      }
    }),
    vscodeApi.commands.registerCommand("uinst.undoLastPatch", async () => {
      if (handlers.onUndo) {
        await handlers.onUndo();
        setPulse(PULSE_STATUS.OBSERVING);
      }
    }),
    vscodeApi.commands.registerCommand("uinst.dismissHud", () => {
      state.panel?.dispose?.();
      state.panel = null;
      setShadowCandidate(null);
    }),
  ];

  context.subscriptions.push(...disposables);
  setPulse(PULSE_STATUS.OBSERVING);

  return {
    ipcClient,
    setPulse,
    setShadowCandidate,
    openReflexHud,
    codeLensProvider,
    getState: () => ({ ...state }),
  };
}

export function deactivate() {}
