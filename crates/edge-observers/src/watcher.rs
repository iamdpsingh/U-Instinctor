//! `.gitignore` + `.uinstignore`-aware pre-filtered watcher planner & 500ms debouncer.

use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::ObserverError;

pub const DEFAULT_DEBOUNCE_MS: u64 = 500;
pub const DEFAULT_MAX_WATCH_FILES: usize = 25_000;

const BUILTIN_EXCLUDES: &[&str] = &[
    ".git",
    ".uinst",
    "node_modules",
    "target",
    "dist",
    ".venv",
    "__pycache__",
];

#[derive(Debug, Clone)]
pub struct IgnoreMatcher {
    patterns: Vec<String>,
}

impl IgnoreMatcher {
    pub fn from_repo(root: &Path) -> Self {
        let mut patterns: Vec<String> = BUILTIN_EXCLUDES.iter().map(|s| (*s).to_string()).collect();
        for name in [".gitignore", ".uinstignore"] {
            let p = root.join(name);
            if let Ok(content) = fs::read_to_string(p) {
                for raw in content.lines() {
                    let line = raw.trim();
                    if line.is_empty() || line.starts_with('#') || line.starts_with('!') {
                        continue;
                    }
                    patterns.push(line.trim_end_matches('/').to_string());
                }
            }
        }
        Self { patterns }
    }

    pub fn is_ignored(&self, rel_path: &Path) -> bool {
        let rel_str = rel_path.to_string_lossy().replace('\\', "/");
        for pat in &self.patterns {
            if matches_pattern(&rel_str, pat) {
                return true;
            }
            for comp in rel_path.components() {
                if let Some(seg) = comp.as_os_str().to_str() {
                    if matches_pattern(seg, pat) {
                        return true;
                    }
                }
            }
        }
        false
    }
}

fn matches_pattern(value: &str, pattern: &str) -> bool {
    let pat = pattern.trim_start_matches('/');
    if pat == value {
        return true;
    }
    if let Some(suffix) = pat.strip_prefix("*.") {
        return value.ends_with(&format!(".{suffix}"));
    }
    if let Some(prefix) = pat.strip_suffix("/*") {
        return value == prefix || value.starts_with(&format!("{prefix}/"));
    }
    if let Some(prefix) = pat.strip_suffix('*') {
        return value.starts_with(prefix);
    }
    false
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "mode", rename_all = "snake_case")]
pub enum WatchMode {
    Native {
        watch_roots: Vec<String>,
        file_count: usize,
    },
    DelegatedToIdeOrWatchman {
        file_count: usize,
        threshold: usize,
    },
}

/// Scans watchable files respecting `.gitignore` + `.uinstignore` prior to watch registration.
/// Switches to `DelegatedToIdeOrWatchman` if count exceeds `max_files`.
pub fn scan_watchable_files(root: &Path, max_files: usize) -> Result<WatchMode, ObserverError> {
    let matcher = IgnoreMatcher::from_repo(root);
    let mut stack = vec![root.to_path_buf()];
    let mut watch_roots = Vec::new();
    let mut file_count = 0usize;

    while let Some(dir) = stack.pop() {
        let rel_dir = dir.strip_prefix(root).unwrap_or(&dir);
        if !rel_dir.as_os_str().is_empty() && matcher.is_ignored(rel_dir) {
            continue;
        }
        watch_roots.push(if rel_dir.as_os_str().is_empty() {
            ".".to_string()
        } else {
            rel_dir.to_string_lossy().replace('\\', "/")
        });

        for entry in fs::read_dir(&dir)? {
            let entry = entry?;
            let path = entry.path();
            let rel = path.strip_prefix(root).unwrap_or(&path);
            if matcher.is_ignored(rel) {
                continue;
            }
            let ftype = entry.file_type()?;
            if ftype.is_symlink() {
                continue;
            }
            if ftype.is_dir() {
                stack.push(path);
            } else if ftype.is_file() {
                file_count += 1;
                if file_count > max_files {
                    return Ok(WatchMode::DelegatedToIdeOrWatchman {
                        file_count,
                        threshold: max_files,
                    });
                }
            }
        }
    }

    watch_roots.sort();
    Ok(WatchMode::Native {
        watch_roots,
        file_count,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct FileChangeBatch {
    pub paths: Vec<String>,
    pub coalesced_events: usize,
    pub flushed_at_ms: u64,
}

#[derive(Debug, Clone)]
pub struct EventDebouncer {
    window_ms: u64,
    pending: BTreeMap<String, u64>,
    raw_count: usize,
}

impl EventDebouncer {
    pub fn new(window_ms: u64) -> Self {
        Self {
            window_ms: window_ms.max(1),
            pending: BTreeMap::new(),
            raw_count: 0,
        }
    }

    pub fn record(&mut self, rel_path: impl Into<PathBuf>, ts_ms: u64) {
        let key = rel_path.into().to_string_lossy().replace('\\', "/");
        self.pending.insert(key, ts_ms);
        self.raw_count += 1;
    }

    /// Flushes entries whose latest timestamp is at least `window_ms` older than `now_ms`.
    pub fn flush_ready(&mut self, now_ms: u64) -> Option<FileChangeBatch> {
        let mut ready = Vec::new();
        self.pending.retain(|path, ts| {
            if now_ms.saturating_sub(*ts) >= self.window_ms {
                ready.push(path.clone());
                false
            } else {
                true
            }
        });
        if ready.is_empty() {
            return None;
        }
        let coalesced = self.raw_count;
        if self.pending.is_empty() {
            self.raw_count = 0;
        }
        Some(FileChangeBatch {
            paths: ready,
            coalesced_events: coalesced,
            flushed_at_ms: now_ms,
        })
    }
}
