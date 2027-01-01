use serde_json::Value;
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};

#[test]
fn end_to_end_offline_local_first_cli_pipeline() {
    let bin = env!("CARGO_BIN_EXE_uinst");
    let state_dir = std::env::temp_dir().join(format!(
        "uinst-cli-e2e-{}",
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |d| d.as_nanos())
    ));
    let sample_src = state_dir.join("sample.ts");
    std::fs::create_dir_all(&state_dir).unwrap_or_else(|e| panic!("{e}"));
    std::fs::write(
        &sample_src,
        "interface Opts { cap: number }\nfunction unused() { return 0; }\nfunction run(o: Opts) { return o.cap; }\n",
    )
    .unwrap_or_else(|e| panic!("{e}"));

    // 1. uinst init --json (zero Docker, zero network)
    let init = Command::new(bin)
        .args([
            "--state-dir",
            state_dir.to_str().unwrap_or("."),
            "--json",
            "init",
        ])
        .output()
        .unwrap_or_else(|e| panic!("{e}"));
    assert!(
        init.status.success(),
        "init failed: {:?}",
        String::from_utf8_lossy(&init.stderr)
    );
    let init_json: Value = serde_json::from_slice(&init.stdout).unwrap_or_else(|e| panic!("{e}"));
    assert_eq!(init_json["initialized"], true);

    // 2. uinst route with secret + AST file -> must scrub secret, extract focal symbol, allow T1, and seal audit
    let route = Command::new(bin)
        .args([
            "--state-dir",
            state_dir.to_str().unwrap_or("."),
            "--json",
            "route",
            "--text",
            "Error connecting postgres://admin:TopSecret99@10.0.0.5:5432/db for dev@acme.io",
            "--file",
            sample_src.to_str().unwrap_or("."),
            "--line",
            "3",
            "--tier",
            "T1",
        ])
        .output()
        .unwrap_or_else(|e| panic!("{e}"));
    assert!(
        route.status.success(),
        "route failed: {:?}",
        String::from_utf8_lossy(&route.stderr)
    );
    let route_json: Value = serde_json::from_slice(&route.stdout).unwrap_or_else(|e| panic!("{e}"));
    assert_eq!(route_json["redaction_status"], "redacted");
    assert_eq!(route_json["policy_allow"], true);
    assert_eq!(route_json["policy_reason"], "t1_shadow_allowed");
    assert_eq!(route_json["ast_focal_symbol"], "run");
    let slice = route_json["context_slice"].as_str().unwrap_or("");
    assert!(
        !slice.contains("TopSecret99"),
        "SECRET LEAKED INTO CONTEXT SLICE!"
    );
    assert!(!slice.contains("dev@acme.io"), "EMAIL PII LEAKED!");

    // 3. uinst audit verify --json -> verifies genesis + route entry cryptographically
    let audit = Command::new(bin)
        .args([
            "--state-dir",
            state_dir.to_str().unwrap_or("."),
            "--json",
            "audit",
            "verify",
        ])
        .output()
        .unwrap_or_else(|e| panic!("{e}"));
    assert!(audit.status.success());
    let audit_json: Value = serde_json::from_slice(&audit.stdout).unwrap_or_else(|e| panic!("{e}"));
    assert_eq!(audit_json["verified"], true);
    assert_eq!(audit_json["entries"], 2);

    // 4. uinst status --json
    let status = Command::new(bin)
        .args([
            "--state-dir",
            state_dir.to_str().unwrap_or("."),
            "--json",
            "status",
        ])
        .output()
        .unwrap_or_else(|e| panic!("{e}"));
    assert!(status.status.success());
    let status_json: Value =
        serde_json::from_slice(&status.stdout).unwrap_or_else(|e| panic!("{e}"));
    assert_eq!(status_json["audit_chain_valid"], true);
    assert_eq!(status_json["pending_outbox"], 1);

    let _ = std::fs::remove_dir_all(&state_dir);
}
