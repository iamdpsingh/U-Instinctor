//! Git hook installer and HEAD SHA cache-invalidation emitter (`P33`).

use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::ObserverError;

const HOOK_MARKER: &str = "# uinst-managed-hook";

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum GitHookKind {
    PreCommit,
    PostCheckout,
    PostMerge,
}

impl GitHookKind {
    pub fn filename(self) -> &'static str {
        match self {
            Self::PreCommit => "pre-commit",
            Self::PostCheckout => "post-checkout",
            Self::PostMerge => "post-merge",
        }
    }

    pub fn all() -> [Self; 3] {
        [Self::PreCommit, Self::PostCheckout, Self::PostMerge]
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct GitInvalidationEvent {
    pub repo_root: String,
    pub hook: GitHookKind,
    pub prev_head: String,
    pub next_head: String,
    pub invalidate_cache: bool,
}

pub fn render_hook_shim(hook: GitHookKind, socket_hint: &str) -> String {
    let name = hook.filename();
    format!(
        "#!/bin/sh\n\
         {HOOK_MARKER} ({name})\n\
         HEAD_SHA=$(git rev-parse HEAD 2>/dev/null || echo \"unknown\")\n\
         uinst cache flush --socket \"{socket_hint}\" --reason \"git:{name}:$HEAD_SHA\" >/dev/null 2>&1 || true\n"
    )
}

/// Installs non-destructive Git hook shims in `.git/hooks/` preserving existing user hooks.
pub fn install_git_hooks(
    repo_root: &Path,
    socket_hint: &str,
) -> Result<Vec<PathBuf>, ObserverError> {
    let git_dir = repo_root.join(".git");
    if !git_dir.is_dir() {
        return Err(ObserverError::NotGitRepo(repo_root.display().to_string()));
    }
    let hooks_dir = git_dir.join("hooks");
    fs::create_dir_all(&hooks_dir)?;

    let mut installed = Vec::new();
    for hook in GitHookKind::all() {
        let hook_path = hooks_dir.join(hook.filename());
        let shim = render_hook_shim(hook, socket_hint);

        if hook_path.exists() {
            let existing = fs::read_to_string(&hook_path)?;
            if existing.contains(HOOK_MARKER) {
                installed.push(hook_path);
                continue;
            }
            let combined = format!(
                "{existing}\n\n{HOOK_MARKER} ({})\nHEAD_SHA=$(git rev-parse HEAD 2>/dev/null || echo \"unknown\")\nuinst cache flush --socket \"{socket_hint}\" --reason \"git:{}:$HEAD_SHA\" >/dev/null 2>&1 || true\n",
                hook.filename(),
                hook.filename()
            );
            fs::write(&hook_path, combined)?;
        } else {
            fs::write(&hook_path, shim)?;
        }

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            fs::set_permissions(&hook_path, fs::Permissions::from_mode(0o755))?;
        }
        installed.push(hook_path);
    }

    Ok(installed)
}

pub fn parse_head_invalidation(
    repo_root: &Path,
    hook: GitHookKind,
    prev_head: &str,
    next_head: &str,
) -> GitInvalidationEvent {
    let changed = prev_head.trim() != next_head.trim() || hook == GitHookKind::PostMerge;
    GitInvalidationEvent {
        repo_root: repo_root.display().to_string(),
        hook,
        prev_head: prev_head.trim().to_string(),
        next_head: next_head.trim().to_string(),
        invalidate_cache: changed,
    }
}
