use edge_wal::{EdgeWal, OutboxRecord, KEY_LEN};
use serde_json::json;
use std::time::{SystemTime, UNIX_EPOCH};

fn test_key() -> [u8; KEY_LEN] {
    [0x42u8; KEY_LEN]
}

fn sample_outbox(status: &str, idem: &str) -> OutboxRecord {
    OutboxRecord {
        event_id: format!("ev-{idem}"),
        tenant_id: "0194b1c0-0000-7000-8000-000000000001".into(),
        org_id: "0194b1c0-0000-7000-8000-000000000002".into(),
        workspace_id: "0194b1c0-0000-7000-8000-000000000010".into(),
        environment: "local".into(),
        idempotency_key: idem.into(),
        kind: "dev.stderr.failed".into(),
        redaction_status: status.into(),
        ttl_seconds: 60,
        payload_json: r#"{"exit_code":1,"msg":"clean"}"#.into(),
    }
}

#[test]
fn rejects_unredacted_dedups_and_survives_disk_reopen() {
    let dir = std::env::temp_dir().join(format!(
        "uinst-wal-test-{}",
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |d| d.as_nanos())
    ));
    std::fs::create_dir_all(&dir).unwrap_or_else(|e| panic!("{e}"));
    let db_path = dir.join("state.db");

    {
        let wal = EdgeWal::open(&db_path, test_key()).unwrap_or_else(|e| panic!("{e}"));
        assert!(wal
            .enqueue_event(&sample_outbox("unverified", "k1"))
            .is_err());
        assert!(wal.enqueue_event(&sample_outbox("blocked", "k2")).is_err());
        assert!(wal
            .enqueue_event(&sample_outbox("redacted", "k3"))
            .unwrap_or(false));
        assert!(!wal
            .enqueue_event(&sample_outbox("redacted", "k3"))
            .unwrap_or(true));
        assert!(wal.db_size_bytes() > 0);
    }

    // Reopen after clean drop/crash simulation -> ciphertext decrypts intact
    let reopened = EdgeWal::open(&db_path, test_key()).unwrap_or_else(|e| panic!("{e}"));
    let pending = reopened
        .pending_events(10)
        .unwrap_or_else(|e| panic!("{e}"));
    assert_eq!(pending.len(), 1);
    assert_eq!(pending[0].0, "ev-k3");
    assert!(pending[0].1.contains("\"exit_code\":1"));

    // Wrong encryption key must fail closed
    let wrong = EdgeWal::open(&db_path, [0x99u8; KEY_LEN]).unwrap_or_else(|e| panic!("{e}"));
    assert!(wrong.pending_events(10).is_err());

    let future = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs() as i64)
        + 120;
    assert_eq!(reopened.expire_stale_events(Some(future)).unwrap_or(0), 1);
    assert!(reopened.pending_events(10).unwrap_or_default().is_empty());

    let _ = std::fs::remove_dir_all(&dir);
}

#[test]
fn enforces_atomic_budget_caps_rollback_and_immutable_audit_chain() {
    let mut wal = EdgeWal::open_in_memory(test_key()).unwrap_or_else(|e| panic!("{e}"));
    let b1 = wal
        .reserve_budget("t:{1}:ws", "t:{1}:m", 400_000, 1_000_000, 5_000_000)
        .unwrap_or_else(|e| panic!("{e}"));
    assert_eq!(b1.ws_used_micro_usd, 400_000);
    assert!(wal
        .reserve_budget("t:{1}:ws", "t:{1}:m", 700_000, 1_000_000, 5_000_000)
        .is_err());

    wal.persist_rollback_handle("rb-1", "t1", "w1", "shadow.apply", "stash@{0}")
        .unwrap_or_else(|e| panic!("{e}"));

    let _ = wal
        .append_audit("t1", json!({"action_kind": "t1", "outcome": "success"}))
        .unwrap_or_else(|e| panic!("{e}"));
    let _ = wal
        .append_audit("t1", json!({"action_kind": "t2", "outcome": "success"}))
        .unwrap_or_else(|e| panic!("{e}"));
    assert_eq!(wal.verify_local_audit_chain().unwrap_or(0), 2);

    assert!(wal
        .raw_execute_for_test(
            "UPDATE local_audit_ledger SET entry_json = '{}' WHERE sequence_num = 1"
        )
        .is_err());
    assert!(wal
        .raw_execute_for_test("DELETE FROM local_audit_ledger WHERE sequence_num = 1")
        .is_err());

    wal.cache_put("t:{1}:k".into(), "cached-val".into());
    assert_eq!(wal.cache_get("t:{1}:k").as_deref(), Some("cached-val"));
    wal.cache_flush();
    assert!(wal.cache_get("t:{1}:k").is_none());
}
