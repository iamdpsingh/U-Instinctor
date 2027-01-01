#![forbid(unsafe_code)]
//! Cross-OS terminal, file, and Git observers for Local-First U-Instinctor (`T2.1`).

pub mod git_hooks;
pub mod terminal;
pub mod watcher;

use serde::{Deserialize, Serialize};
use thiserror::Error;

pub use git_hooks::{
    install_git_hooks, parse_head_invalidation, render_hook_shim, GitHookKind, GitInvalidationEvent,
};
pub use terminal::{
    normalize_exit_event, render_shell_hook, ShellKind, StderrRingBuffer, TerminalExitInput,
    TerminalFailureEvent,
};
pub use watcher::{
    scan_watchable_files, EventDebouncer, FileChangeBatch, IgnoreMatcher, WatchMode,
    DEFAULT_DEBOUNCE_MS, DEFAULT_MAX_WATCH_FILES,
};

#[derive(Debug, Error)]
pub enum ObserverError {
    #[error("i/o error: {0}")]
    Io(#[from] std::io::Error),
    #[error("not a git repository: {0}")]
    NotGitRepo(String),
    #[error("redaction failed: {0}")]
    Redaction(String),
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "event_type")]
pub enum ObserverEvent {
    #[serde(rename = "dev.stderr.failed")]
    DevStderrFailed(TerminalFailureEvent),
    #[serde(rename = "dev.file.changed")]
    DevFileChanged(FileChangeBatch),
    #[serde(rename = "dev.git.head_changed")]
    DevGitHeadChanged(GitInvalidationEvent),
}
