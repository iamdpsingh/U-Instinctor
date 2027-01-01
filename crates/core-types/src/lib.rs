//! Schema-first Rust contracts compiled from `schemas/*.schema.json`.
#![forbid(unsafe_code)]

pub mod generated;
pub use generated::*;

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn golden_json() -> serde_json::Value {
        let mut path = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        path.push("../../tests/contract/fixtures/golden_v1.json");
        let raw = std::fs::read_to_string(&path).unwrap_or_else(|e| panic!("read failed: {e}"));
        serde_json::from_str(&raw).unwrap_or_else(|e| panic!("parse failed: {e}"))
    }

    #[test]
    fn round_trips_all_golden_v1_fixtures() {
        let g = golden_json();
        let ev: InstinctEventV1 = serde_json::from_value(g["valid_instinct_event"].clone())
            .unwrap_or_else(|e| panic!("{e}"));
        assert_eq!(ev.spec_version, "1.0");
        let dev: DevStderrFailedV1 =
            serde_json::from_value(ev.payload.clone()).unwrap_or_else(|e| panic!("{e}"));
        assert_eq!(dev.exit_code, 1);

        let rtr: RouterContextCapturedV1 =
            serde_json::from_value(g["valid_router_context"].clone())
                .unwrap_or_else(|e| panic!("{e}"));
        assert_eq!(rtr.active_app, "VSCode");

        let ops: OpsWebhookAnomalyV1 =
            serde_json::from_value(g["valid_ops_webhook_anomaly"].clone())
                .unwrap_or_else(|e| panic!("{e}"));
        assert_eq!(ops.anomaly_type, "http_5xx_spike");

        let a1: AuditEntryV1 =
            serde_json::from_value(g["valid_audit_entry_minimal_blueprint"].clone())
                .unwrap_or_else(|e| panic!("{e}"));
        assert_eq!(a1.sequence_num, 1);
        let a2: AuditEntryV1 =
            serde_json::from_value(g["valid_audit_entry_adr0007_extended"].clone())
                .unwrap_or_else(|e| panic!("{e}"));
        assert_eq!(a2.environment.as_deref(), Some("prod"));
    }

    #[test]
    fn rejects_unknown_fields_fail_closed() {
        let mut g = golden_json()["valid_router_context"].clone();
        if let Some(obj) = g.as_object_mut() {
            obj.insert("injected_field".into(), serde_json::json!("evil"));
        }
        assert!(serde_json::from_value::<RouterContextCapturedV1>(g).is_err());
    }
}
