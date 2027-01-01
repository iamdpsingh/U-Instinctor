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
        capabilities: vec![
            "bridge_v1",
            "edge_redactor_v1",
            "audit_chain_v1",
            "policy_eval_v1",
            "ast_slicer_v1",
        ],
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

/// Seals a JSON audit entry with RFC 8785 JCS SHA-256 `entry_hash` via `crates/audit-chain`.
#[napi]
pub fn seal_audit_entry_json(entry_json: String) -> napi::Result<String> {
    let mut val: serde_json::Value = serde_json::from_str(&entry_json)
        .map_err(|err| napi::Error::from_reason(format!("invalid json: {err}")))?;
    audit_chain::seal_entry(&mut val).map_err(|err| napi::Error::from_reason(err.to_string()))?;
    serde_json::to_string(&val)
        .map_err(|err| napi::Error::from_reason(format!("serialization failed: {err}")))
}

/// Verifies a JSON array of audit entries for monotonic sequences, links, and SHA-256 integrity.
#[napi]
pub fn verify_audit_chain_json(entries_json: String) -> napi::Result<bool> {
    let entries: Vec<serde_json::Value> = serde_json::from_str(&entries_json)
        .map_err(|err| napi::Error::from_reason(format!("invalid json: {err}")))?;
    Ok(audit_chain::verify_chain(&entries).is_ok())
}

/// Evaluates `autonomy.rego` in-process via pure-Rust `regorus` (fail-closed).
#[napi]
pub fn evaluate_autonomy_json(input_json: String) -> napi::Result<String> {
    let val: serde_json::Value = serde_json::from_str(&input_json)
        .map_err(|err| napi::Error::from_reason(format!("invalid json: {err}")))?;
    let decision = match policy_eval::PolicyEvaluator::embedded() {
        Ok(eval) => eval.evaluate_fail_closed(&val),
        Err(_) => policy_eval::PolicyDecision::fail_closed("fail_closed_engine_error"),
    };
    serde_json::to_string(&decision)
        .map_err(|err| napi::Error::from_reason(format!("serialization failed: {err}")))
}

/// Slices source code to focal + 1-hop AST symbols under strict <=25% / <=8192 token budget.
#[napi]
pub fn slice_code_context_json(
    language: String,
    source: String,
    focus_line: u32,
    max_tokens: u32,
) -> napi::Result<String> {
    let res = ast_slicer::slice_code(&language, &source, focus_line as usize, max_tokens as usize)
        .map_err(|err| napi::Error::from_reason(err.to_string()))?;
    serde_json::to_string(&res)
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
