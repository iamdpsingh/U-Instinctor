#![allow(clippy::expect_used, clippy::unwrap_used)]

use edge_sync::{EdgeSyncRelay, LeafnodeTlsConfig, LeafnodeTransport, OutboundFrame, SyncError};
use edge_wal::{EdgeWal, OutboxRecord};

struct MockTransport {
    fail_on_call: Option<usize>,
    calls: usize,
    published: Vec<OutboundFrame>,
}

impl LeafnodeTransport for MockTransport {
    fn publish(&mut self, frame: &OutboundFrame) -> Result<(), SyncError> {
        self.calls += 1;
        if self.fail_on_call == Some(self.calls) {
            return Err(SyncError::Transport("transient link drop".into()));
        }
        self.published.push(frame.clone());
        Ok(())
    }
}

fn sample_tls() -> LeafnodeTlsConfig {
    LeafnodeTlsConfig {
        endpoint: "tls://leaf.eu-central.uinstinctor.internal:7422".into(),
        min_tls_version: "1.3".into(),
        require_mtls: true,
        client_cert_path: Some("/etc/uinst/client.crt".into()),
        client_key_path: Some("/etc/uinst/client.key".into()),
        ca_bundle_path: Some("/etc/uinst/ca.crt".into()),
    }
}

#[test]
fn relay_enforces_tls13_mtls_expires_stale_offline_events_and_recovers_losslessly() {
    let mut bad = sample_tls();
    bad.min_tls_version = "1.2".into();
    assert!(EdgeSyncRelay::new(bad, "tenant-a", "dev-daemon").is_err());
    assert!(EdgeSyncRelay::new(sample_tls(), "tenant.*", "dev-daemon").is_err());

    let wal = EdgeWal::open_in_memory([7u8; 32]).expect("wal");
    wal.enqueue_event(&OutboxRecord {
        event_id: "ev-stale".into(),
        tenant_id: "tenant-a".into(),
        org_id: "org-1".into(),
        workspace_id: "ws-1".into(),
        environment: "prod".into(),
        idempotency_key: "idem-stale".into(),
        kind: "ops.webhook.anomaly".into(),
        redaction_status: "verified_clean".into(),
        ttl_seconds: 10,
        payload_json: r#"{"action":"stale"}"#.into(),
    })
    .expect("enqueue stale");

    wal.enqueue_event(&OutboxRecord {
        event_id: "ev-fresh".into(),
        tenant_id: "tenant-a".into(),
        org_id: "org-1".into(),
        workspace_id: "ws-1".into(),
        environment: "prod".into(),
        idempotency_key: "idem-fresh".into(),
        kind: "dev.stderr.failed".into(),
        redaction_status: "redacted".into(),
        ttl_seconds: 3600,
        payload_json: r#"{"action":"fresh"}"#.into(),
    })
    .expect("enqueue fresh");

    let mut relay = EdgeSyncRelay::new(sample_tls(), "tenant-a", "dev-daemon").expect("relay");
    let future_epoch = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .expect("clock")
        .as_secs() as i64
        + 60;

    // First attempt drops link on fresh event -> checkpoint does NOT advance.
    let mut flaky = MockTransport {
        fail_on_call: Some(1),
        calls: 0,
        published: Vec::new(),
    };
    assert!(relay
        .sync_batch(&wal, &mut flaky, 10, Some(future_epoch))
        .is_err());
    assert_eq!(relay.checkpoint_seq(), 0);

    // Reconnect succeeds: stale event already expired (never sent), fresh event delivered once.
    let mut healthy = MockTransport {
        fail_on_call: None,
        calls: 0,
        published: Vec::new(),
    };
    let report = relay
        .sync_batch(&wal, &mut healthy, 10, Some(future_epoch))
        .expect("sync ok");
    assert_eq!(report.published, 1);
    assert_eq!(report.checkpoint_seq, 1);
    assert_eq!(healthy.published.len(), 1);
    assert_eq!(healthy.published[0].subject, "uinst.v1.tenant-a.dev-daemon");
    assert_eq!(healthy.published[0].msg_id, "ev-fresh");

    // Re-running sync does NOT duplicate already-acked events.
    let report2 = relay
        .sync_batch(&wal, &mut healthy, 10, Some(future_epoch))
        .expect("sync idempotent");
    assert_eq!(report2.published, 0);
    assert_eq!(report2.skipped_already_acked, 1);
}
