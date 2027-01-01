#![allow(clippy::expect_used, clippy::unwrap_used)]

use std::fs;
use std::path::PathBuf;

use edge_observers::{
    install_git_hooks, normalize_exit_event, parse_head_invalidation, render_shell_hook,
    scan_watchable_files, EventDebouncer, GitHookKind, IgnoreMatcher, ShellKind, StderrRingBuffer,
    TerminalExitInput, WatchMode, DEFAULT_DEBOUNCE_MS,
};

fn unique_temp_dir(label: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!(
        "uinst-observers-{label}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .expect("clock")
            .as_nanos()
    ));
    fs::create_dir_all(&dir).expect("mkdir");
    dir
}

#[test]
fn terminal_observer_redacts_secrets_windows_stderr_and_skips_exit_zero() {
    let ok_input = TerminalExitInput {
        shell: ShellKind::Zsh,
        command: "cargo test".into(),
        cwd: "/repo".into(),
        exit_code: 0,
        duration_ms: 42,
        stderr_raw: String::new(),
    };
    assert!(normalize_exit_event(&ok_input, 200).expect("ok").is_none());

    let canary_ghp = ["ghp_", "0123456789", "abcdefghijklmnopqrstuvwxyz"].concat();
    let canary_bearer = ["secret_", "token_1234567890abcdef"].concat();
    let mut ring = StderrRingBuffer::new(3);
    ring.push_chunk(&format!(
        "line1\nline2\nerror: failed auth with {canary_ghp}\nline4"
    ));
    assert_eq!(ring.len(), 3);

    let fail_input = TerminalExitInput {
        shell: ShellKind::Bash,
        command: format!("curl -H 'Authorization: Bearer {canary_bearer}' https://api.example.com"),
        cwd: "/repo".into(),
        exit_code: 22,
        duration_ms: 150,
        stderr_raw: ring.as_text(),
    };
    let ev = normalize_exit_event(&fail_input, 200)
        .expect("norm")
        .expect("some failure");
    assert_eq!(ev.exit_code, 22);
    assert!(!ev.stderr_windowed.contains(&canary_ghp));
    assert!(!ev.command_redacted.contains(&canary_bearer));
    assert!(ev.redacted_count >= 2);
    assert_eq!(ev.scanner_digest.len(), 64);

    assert!(render_shell_hook(ShellKind::Zsh, "/tmp/u.sock").contains("add-zsh-hook"));
    assert!(render_shell_hook(ShellKind::Bash, "/tmp/u.sock").contains("PROMPT_COMMAND"));
    assert!(
        render_shell_hook(ShellKind::PowerShell, "\\\\.\\pipe\\uinst").contains("LASTEXITCODE")
    );
}

#[test]
fn watcher_respects_gitignore_uinstignore_delegates_large_repos_and_debounces() {
    let dir = unique_temp_dir("watch");
    fs::write(dir.join(".gitignore"), "build/\n*.log\n").expect("gitignore");
    fs::write(dir.join(".uinstignore"), "secrets_local/\n").expect("uinstignore");
    fs::create_dir_all(dir.join("src")).expect("src");
    fs::create_dir_all(dir.join("build")).expect("build");
    fs::create_dir_all(dir.join("node_modules/pkg")).expect("nm");
    fs::create_dir_all(dir.join("secrets_local")).expect("sec");
    fs::write(dir.join("src/main.rs"), "fn main() {}").expect("main");
    fs::write(dir.join("src/debug.log"), "noise").expect("log");
    fs::write(dir.join("build/out.bin"), "bin").expect("out");
    fs::write(dir.join("node_modules/pkg/index.js"), "js").expect("nmf");
    fs::write(dir.join("secrets_local/key.txt"), "nope").expect("secf");

    let matcher = IgnoreMatcher::from_repo(&dir);
    assert!(matcher.is_ignored(std::path::Path::new("build/out.bin")));
    assert!(matcher.is_ignored(std::path::Path::new("src/debug.log")));
    assert!(matcher.is_ignored(std::path::Path::new("node_modules/pkg/index.js")));
    assert!(matcher.is_ignored(std::path::Path::new("secrets_local/key.txt")));
    assert!(!matcher.is_ignored(std::path::Path::new("src/main.rs")));

    let mode = scan_watchable_files(&dir, 100).expect("scan");
    assert_eq!(
        mode,
        WatchMode::Native {
            watch_roots: vec![".".into(), "src".into()],
            file_count: 3, // .gitignore, .uinstignore, src/main.rs
        }
    );

    let delegated = scan_watchable_files(&dir, 2).expect("scan over threshold");
    assert_eq!(
        delegated,
        WatchMode::DelegatedToIdeOrWatchman {
            file_count: 3,
            threshold: 2,
        }
    );

    let mut debouncer = EventDebouncer::new(DEFAULT_DEBOUNCE_MS);
    debouncer.record("src/main.rs", 1_000);
    debouncer.record("src/main.rs", 1_200);
    assert!(debouncer.flush_ready(1_500).is_none());
    let batch = debouncer.flush_ready(1_700).expect("flushed");
    assert_eq!(batch.paths, vec!["src/main.rs".to_string()]);
    assert_eq!(batch.coalesced_events, 2);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn git_hooks_install_idempotently_preserve_existing_hooks_and_emit_invalidation() {
    let dir = unique_temp_dir("git");
    let hooks_dir = dir.join(".git/hooks");
    fs::create_dir_all(&hooks_dir).expect("hooks");
    fs::write(
        hooks_dir.join("pre-commit"),
        "#!/bin/sh\necho custom-hook\n",
    )
    .expect("existing");

    let installed = install_git_hooks(&dir, "/tmp/uinst.sock").expect("install");
    assert_eq!(installed.len(), 3);

    let pre = fs::read_to_string(hooks_dir.join("pre-commit")).expect("read");
    assert!(pre.contains("echo custom-hook"));
    assert!(pre.contains("uinst cache flush"));

    // Second install must be idempotent (no duplicated lines).
    install_git_hooks(&dir, "/tmp/uinst.sock").expect("reinstall");
    let pre_again = fs::read_to_string(hooks_dir.join("pre-commit")).expect("read2");
    assert_eq!(pre, pre_again);

    let ev = parse_head_invalidation(&dir, GitHookKind::PostCheckout, "aaa", "bbb");
    assert!(ev.invalidate_cache);
    let same = parse_head_invalidation(&dir, GitHookKind::PostCheckout, "aaa", "aaa");
    assert!(!same.invalidate_cache);

    let _ = fs::remove_dir_all(&dir);
}
