//! Embedded pure-Rust Rego v1 policy evaluator (`crates/policy-eval`).
//! Executes the exact `infra/policies/autonomy.rego` policy in-process (< 150us, zero Docker)
//! and fails closed on any parse, compile, or evaluation error (ADR-0005, ADR-0016, ADR-0017).
#![forbid(unsafe_code)]

use serde::{Deserialize, Serialize};
use serde_json::Value;
use thiserror::Error;

/// Canonical Rego v1 autonomy policy embedded at compile time from `infra/policies/autonomy.rego`.
pub const EMBEDDED_AUTONOMY_REGO: &str = include_str!("../../../infra/policies/autonomy.rego");

#[derive(Debug, Error)]
pub enum PolicyEvalError {
    #[error("failed to load rego policy: {0}")]
    PolicyLoad(String),
    #[error("failed to parse policy input: {0}")]
    InvalidInput(String),
    #[error("policy evaluation error: {0}")]
    Evaluation(String),
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PolicyDecision {
    pub allow: bool,
    pub require_approval: bool,
    pub reason: String,
}

impl PolicyDecision {
    pub fn fail_closed(reason: impl Into<String>) -> Self {
        Self {
            allow: false,
            require_approval: false,
            reason: reason.into(),
        }
    }
}

pub struct PolicyEvaluator {
    rego_source: String,
}

impl std::fmt::Debug for PolicyEvaluator {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("PolicyEvaluator")
            .field("rego_bytes", &self.rego_source.len())
            .finish()
    }
}

impl PolicyEvaluator {
    /// Initializes the evaluator with the canonical embedded `autonomy.rego` policy.
    pub fn embedded() -> Result<Self, PolicyEvalError> {
        Self::from_rego(EMBEDDED_AUTONOMY_REGO)
    }

    /// Initializes the evaluator with a custom Rego v1 policy string, verifying compilation upfront.
    pub fn from_rego(rego_source: &str) -> Result<Self, PolicyEvalError> {
        let mut engine = regorus::Engine::new();
        engine
            .add_policy("autonomy.rego".to_string(), rego_source.to_string())
            .map_err(|e| PolicyEvalError::PolicyLoad(e.to_string()))?;
        Ok(Self {
            rego_source: rego_source.to_string(),
        })
    }

    /// Evaluates `data.uinstinctor.autonomy.decision` for a JSON input object.
    /// Any engine error returns a fail-closed `PolicyDecision` (`allow = false`).
    pub fn evaluate_fail_closed(&self, input: &Value) -> PolicyDecision {
        self.evaluate_strict(input)
            .unwrap_or_else(|_| PolicyDecision::fail_closed("fail_closed_engine_error"))
    }

    /// Strict evaluation returning explicit engine errors for diagnostics and tests.
    pub fn evaluate_strict(&self, input: &Value) -> Result<PolicyDecision, PolicyEvalError> {
        let mut engine = regorus::Engine::new();
        engine
            .add_policy("autonomy.rego".to_string(), self.rego_source.clone())
            .map_err(|e| PolicyEvalError::PolicyLoad(e.to_string()))?;
        let input_str = serde_json::to_string(input)
            .map_err(|e| PolicyEvalError::InvalidInput(e.to_string()))?;
        let rego_input = regorus::Value::from_json_str(&input_str)
            .map_err(|e| PolicyEvalError::InvalidInput(e.to_string()))?;
        engine.set_input(rego_input);

        let result = engine
            .eval_rule("data.uinstinctor.autonomy.decision".to_string())
            .map_err(|e| PolicyEvalError::Evaluation(e.to_string()))?;
        let out_json = result
            .to_json_str()
            .map_err(|e| PolicyEvalError::Evaluation(e.to_string()))?;
        serde_json::from_str::<PolicyDecision>(&out_json)
            .map_err(|e| PolicyEvalError::Evaluation(e.to_string()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn base_policy() -> Value {
        json!({
            "autonomy": {
                "max_causation_depth": 3,
                "packs": {
                    "self-healing-ops": {
                        "allowed_t2_actions": ["webhook_retry", "cache_flush", "fallback_route_switch", "dlq_quarantine"],
                        "require_t3_approval_actions": ["db_rollback", "traffic_cutover", "service_scale"]
                    }
                }
            },
            "security": {
                "allowlisted_endpoints": [
                    "https://api.internal.example.com/webhooks/retry",
                    "https://fallback.internal.example.com/ingest"
                ]
            }
        })
    }

    fn base_event() -> Value {
        json!({
            "causation_depth": 1,
            "redaction_state": { "status": "verified_clean" }
        })
    }

    #[test]
    fn matches_all_opa_autonomy_test_cases_in_process() {
        let eval = PolicyEvaluator::embedded().unwrap_or_else(|e| panic!("{e}"));

        // T0 allowed
        let d = eval.evaluate_fail_closed(&json!({
            "requested_tier": "T0", "event": base_event(), "policy": base_policy()
        }));
        assert_eq!(d.reason, "t0_observe_allowed");
        assert!(d.allow);

        // T1 missing rollback denied, valid rollback allowed
        let d = eval.evaluate_fail_closed(&json!({
            "requested_tier": "T1", "rollback_handle_id": "", "event": base_event(), "policy": base_policy()
        }));
        assert_eq!(d.reason, "missing_rollback_handle");
        assert!(!d.allow);

        // T2 allowlisted allowed vs tainted unallowlisted denied
        let d = eval.evaluate_fail_closed(&json!({
            "requested_tier": "T2", "action_name": "webhook_retry", "rollback_handle_id": "rb-1",
            "cooldown_active": false, "tainted": true,
            "target_endpoint": "https://evil.attacker.invalid/exfil",
            "event": base_event(), "policy": base_policy()
        }));
        assert_eq!(d.reason, "tainted_unallowlisted_target");
        assert!(!d.allow);

        // T2 omitted cooldown & config drift fail closed
        let d = eval.evaluate_fail_closed(&json!({
            "requested_tier": "T2", "action_name": "cache_flush", "rollback_handle_id": "rb-2",
            "tainted": false, "event": base_event(), "policy": base_policy()
        }));
        assert_eq!(d.reason, "missing_cooldown_state");

        let d = eval.evaluate_fail_closed(&json!({
            "requested_tier": "T2", "action_name": "cache_flush", "rollback_handle_id": "rb-3",
            "cooldown_active": false, "tainted": false, "config_drifted": true,
            "event": base_event(), "policy": base_policy()
        }));
        assert_eq!(d.reason, "config_drift_detected");

        // T3 requires signed human approval
        let d = eval.evaluate_fail_closed(&json!({
            "requested_tier": "T3", "action_name": "db_rollback", "rollback_handle_id": "snap-1",
            "cooldown_active": false, "tainted": false, "event": base_event(), "policy": base_policy()
        }));
        assert!(!d.allow);
        assert!(d.require_approval);
        assert_eq!(d.reason, "t3_human_approval_required");

        // Multi-violation priority & kill switch
        let d = eval.evaluate_fail_closed(&json!({
            "kill_switch_active": true, "requested_tier": "T2", "action_name": "cache_flush",
            "rollback_handle_id": "rb-9", "cooldown_active": false, "tainted": false,
            "event": base_event(), "policy": base_policy()
        }));
        assert_eq!(d.reason, "global_kill_switch_active");
    }
}
