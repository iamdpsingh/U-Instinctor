//! Terminal exit & stderr observer with cross-OS shell hooks and fail-closed redaction.

use std::collections::VecDeque;

use ast_slicer::window_stderr;
use edge_redactor::{RedactionConfig, RedactionSession};
use serde::{Deserialize, Serialize};

use crate::ObserverError;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ShellKind {
    Zsh,
    Bash,
    PowerShell,
}

#[derive(Debug, Clone)]
pub struct StderrRingBuffer {
    max_lines: usize,
    lines: VecDeque<String>,
}

impl StderrRingBuffer {
    pub fn new(max_lines: usize) -> Self {
        Self {
            max_lines: max_lines.max(1),
            lines: VecDeque::with_capacity(max_lines.min(512)),
        }
    }

    pub fn push_line(&mut self, line: impl Into<String>) {
        if self.lines.len() >= self.max_lines {
            self.lines.pop_front();
        }
        self.lines.push_back(line.into());
    }

    pub fn push_chunk(&mut self, chunk: &str) {
        for line in chunk.lines() {
            self.push_line(line);
        }
    }

    pub fn as_text(&self) -> String {
        self.lines.iter().cloned().collect::<Vec<_>>().join("\n")
    }

    pub fn len(&self) -> usize {
        self.lines.len()
    }

    pub fn is_empty(&self) -> bool {
        self.lines.is_empty()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TerminalExitInput {
    pub shell: ShellKind,
    pub command: String,
    pub cwd: String,
    pub exit_code: i32,
    pub duration_ms: u64,
    pub stderr_raw: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TerminalFailureEvent {
    pub shell: ShellKind,
    pub command_redacted: String,
    pub cwd: String,
    pub exit_code: i32,
    pub duration_ms: u64,
    pub stderr_windowed: String,
    pub dropped_lines: usize,
    pub redacted_count: u64,
    pub scanner_digest: String,
}

/// Normalizes a non-zero command exit into a redacted, windowed `TerminalFailureEvent`.
/// Returns `Ok(None)` when `exit_code == 0`.
pub fn normalize_exit_event(
    input: &TerminalExitInput,
    max_stderr_lines: usize,
) -> Result<Option<TerminalFailureEvent>, ObserverError> {
    if input.exit_code == 0 {
        return Ok(None);
    }

    let mut session = RedactionSession::new(RedactionConfig::default())
        .map_err(|e| ObserverError::Redaction(e.to_string()))?;
    let cmd_redacted = session
        .redact(&input.command)
        .map_err(|e| ObserverError::Redaction(e.to_string()))?;
    let stderr_redacted = session
        .redact(&input.stderr_raw)
        .map_err(|e| ObserverError::Redaction(e.to_string()))?;

    let raw_lines = stderr_redacted.scrubbed.lines().count();
    let stderr_windowed = window_stderr(&stderr_redacted.scrubbed, max_stderr_lines.max(1));
    let kept_lines = stderr_windowed.lines().count();

    Ok(Some(TerminalFailureEvent {
        shell: input.shell,
        command_redacted: cmd_redacted.scrubbed,
        cwd: input.cwd.clone(),
        exit_code: input.exit_code,
        duration_ms: input.duration_ms,
        stderr_windowed,
        dropped_lines: raw_lines.saturating_sub(kept_lines),
        redacted_count: cmd_redacted.redacted_count + stderr_redacted.redacted_count,
        scanner_digest: stderr_redacted.scanner_digest,
    }))
}

/// Renders non-blocking cross-OS shell integration hooks (zsh, bash, PowerShell/ConPTY).
pub fn render_shell_hook(shell: ShellKind, socket_hint: &str) -> String {
    match shell {
        ShellKind::Zsh => format!(
            "# U-Instinctor zsh observer (non-blocking)\n\
             _uinst_preexec() {{ _UINST_CMD=\"$1\"; _UINST_T0=$EPOCHREALTIME; }}\n\
             _uinst_precmd() {{ local rc=$?; if [[ $rc -ne 0 && -n \"$_UINST_CMD\" ]]; then \
             uinst route --socket \"{socket_hint}\" --exit-code \"$rc\" --cmd \"$_UINST_CMD\" >/dev/null 2>&1 &! ; fi; _UINST_CMD=\"\"; }}\n\
             autoload -Uz add-zsh-hook && add-zsh-hook preexec _uinst_preexec && add-zsh-hook precmd _uinst_precmd\n"
        ),
        ShellKind::Bash => format!(
            "# U-Instinctor bash observer (non-blocking)\n\
             _uinst_preexec() {{ _UINST_CMD=\"$BASH_COMMAND\"; }}\n\
             _uinst_precmd() {{ local rc=$?; if [ \"$rc\" -ne 0 ] && [ -n \"$_UINST_CMD\" ]; then \
             (uinst route --socket \"{socket_hint}\" --exit-code \"$rc\" --cmd \"$_UINST_CMD\" >/dev/null 2>&1 &) ; fi; _UINST_CMD=\"\"; }}\n\
             trap '_uinst_preexec' DEBUG\n\
             PROMPT_COMMAND=\"_uinst_precmd${{PROMPT_COMMAND:+;$PROMPT_COMMAND}}\"\n"
        ),
        ShellKind::PowerShell => format!(
            "# U-Instinctor PowerShell / ConPTY observer (non-blocking)\n\
             function global:Prompt {{ $rc = $LASTEXITCODE; if ($rc -and $rc -ne 0) {{ \
             Start-Job -ScriptBlock {{ param($s,$c) uinst route --socket $s --exit-code $c }} -ArgumentList \"{socket_hint}\",$rc | Out-Null }} ; \"PS $($executionContext.SessionState.Path.CurrentLocation)> \" }}\n"
        ),
    }
}
