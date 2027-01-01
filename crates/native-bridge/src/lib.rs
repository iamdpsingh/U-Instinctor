//! Native Node-API bridge exposing U-Instinctor's pure-Rust core crates to Node.js 22 (ADR-0017).

use napi_derive::napi;
use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct NativeCoreInfo {
    pub crate_name: &'static str,
    pub version: &'static str,
    pub capabilities: Vec<&'static str>,
}

/// Returns native bridge metadata as JSON for health and parity checks.
#[napi]
pub fn native_core_info_json() -> napi::Result<String> {
    let info = NativeCoreInfo {
        crate_name: "uinst-native-bridge",
        version: env!("CARGO_PKG_VERSION"),
        capabilities: vec!["bridge_v1", "edge_redactor_v1"],
    };
    serde_json::to_string(&info)
        .map_err(|err| napi::Error::from_reason(format!("serialization failed: {err}")))
}

/// Synchronously scrubs secrets, high-entropy assignments, and PII via `crates/edge-redactor`.
#[napi]
pub fn redact_text_json(
    input: String,
    policy_version: String,
    scrub_pii: bool,
) -> napi::Result<String> {
    let cfg = edge_redactor::RedactionConfig {
        policy_version,
        scrub_pii,
        ..edge_redactor::RedactionConfig::default()
    };
    let mut session = edge_redactor::RedactionSession::new(cfg)
        .map_err(|err| napi::Error::from_reason(err.to_string()))?;
    let output = session
        .redact(&input)
        .map_err(|err| napi::Error::from_reason(err.to_string()))?;
    serde_json::to_string(&output)
        .map_err(|err| napi::Error::from_reason(format!("serialization failed: {err}")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn info_json_reports_version_and_capabilities() {
        let raw = native_core_info_json().unwrap_or_else(|e| panic!("unexpected error: {e}"));
        assert!(raw.contains("uinst-native-bridge"));
        assert!(raw.contains("bridge_v1"));
    }
}
