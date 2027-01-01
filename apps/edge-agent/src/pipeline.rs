//! Local-First Sense -> Redact -> AST Slice -> Policy -> WAL -> Audit execution pipeline.

use ast_slicer::{slice_code, window_stderr, MAX_SLICE_TOKENS, MAX_STDERR_LINES};
use chrono::Utc;
use edge_redactor::{RedactionConfig, RedactionSession};
use edge_wal::{EdgeWal, OutboxRecord, KEY_LEN};
use policy_eval::PolicyEvaluator;
use rand::RngCore;
use serde::Serialize;
use serde_json::json;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use uuid::Uuid;

pub const DEFAULT_TENANT_ID: &str = "0194b1c0-0000-7000-8000-000000000001";
pub const DEFAULT_ORG_ID: &str = "0194b1c0-0000-7000-8000-000000000002";
pub const DEFAULT_WORKSPACE_ID: &str = "0194b1c0-0000-7000-8000-000000000010";

#[derive(Debug, Clone)]
pub struct RouteRequest {
    pub raw_text: String,
    pub language: Option<String>,
    pub source_file: Option<PathBuf>,
    pub focus_line: usize,
    pub requested_tier: String,
}

#[derive(Debug, Serialize)]
pub struct RouteOutcome {
    pub event_id: String,
    pub correlation_id: String,
    pub redaction_status: String,
    pub redacted_count: u64,
    pub scanner_digest: String,
    pub policy_allow: bool,
    pub policy_reason: String,
    pub cache_hit: bool,
    pub ast_focal_symbol: Option<String>,
    pub context_slice: String,
    pub audit_entry_hash: String,
}

pub fn load_or_create_key(state_dir: &Path) -> Result<[u8; KEY_LEN], String> {
    std::fs::create_dir_all(state_dir).map_err(|e| format!("mkdir failed: {e}"))?;
    let key_path = state_dir.join("wal.key");
    if key_path.exists() {
        let hex_str =
            std::fs::read_to_string(&key_path).map_err(|e| format!("read key failed: {e}"))?;
        let bytes = hex::decode(hex_str.trim()).map_err(|e| format!("corrupt key: {e}"))?;
        let arr: [u8; KEY_LEN] = bytes
            .try_into()
            .map_err(|_| "invalid wal.key length".to_string())?;
        return Ok(arr);
    }
    let mut key = [0u8; KEY_LEN];
    rand::rngs::OsRng.fill_bytes(&mut key);
    std::fs::write(&key_path, hex::encode(key)).map_err(|e| format!("write key failed: {e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&key_path, std::fs::Permissions::from_mode(0o600));
    }
    Ok(key)
}

pub fn open_local_wal(state_dir: &Path) -> Result<EdgeWal, String> {
    let key = load_or_create_key(state_dir)?;
    EdgeWal::open(&state_dir.join("state.db"), key).map_err(|e| e.to_string())
}

pub fn run_local_pipeline(wal: &mut EdgeWal, req: &RouteRequest) -> Result<RouteOutcome, String> {
    let mut redactor =
        RedactionSession::new(RedactionConfig::default()).map_err(|e| e.to_string())?;
    let windowed = window_stderr(&req.raw_text, MAX_STDERR_LINES);
    let red = redactor.redact(&windowed).map_err(|e| e.to_string())?;

    let mut focal_symbol = None;
    let mut context_slice = red.scrubbed.clone();
    if let Some(ref file_path) = req.source_file {
        let raw_src =
            std::fs::read_to_string(file_path).map_err(|e| format!("read source failed: {e}"))?;
        let scrubbed_src = redactor.redact(&raw_src).map_err(|e| e.to_string())?;
        let lang = req
            .language
            .clone()
            .or_else(|| {
                file_path
                    .extension()
                    .and_then(|e| e.to_str())
                    .map(str::to_string)
            })
            .unwrap_or_else(|| "text".to_string());
        let sliced = slice_code(
            &lang,
            &scrubbed_src.scrubbed,
            req.focus_line,
            MAX_SLICE_TOKENS,
        )
        .map_err(|e| e.to_string())?;
        focal_symbol = sliced.focal_symbol;
        context_slice = format!("{}\n---\n{}", red.scrubbed, sliced.slice);
    }

    let event_id = Uuid::now_v7().to_string();
    let correlation_id = Uuid::now_v7().to_string();
    let cache_key = format!(
        "t:{{{DEFAULT_TENANT_ID}}}:w:{DEFAULT_WORKSPACE_ID}:e:local:exact:{}",
        hex::encode(Sha256::digest(context_slice.as_bytes()))
    );
    let cache_hit = wal.cache_get(&cache_key).is_some();

    let rollback_handle_id = if req.requested_tier != "T0" {
        let hid = format!("local-rb-{event_id}");
        wal.persist_rollback_handle(
            &hid,
            DEFAULT_TENANT_ID,
            DEFAULT_WORKSPACE_ID,
            "local.route",
            "noop-shadow-checkpoint",
        )
        .map_err(|e| e.to_string())?;
        Some(hid)
    } else {
        None
    };

    let policy_input = json!({
        "requested_tier": req.requested_tier,
        "rollback_handle_id": rollback_handle_id,
        "cooldown_active": false,
        "tainted": false,
        "event": {
            "causation_depth": 0,
            "redaction_state": { "status": red.status }
        },
        "policy": {
            "autonomy": {
                "max_causation_depth": 3,
                "packs": { "self-healing-ops": { "allowed_t2_actions": [], "require_t3_approval_actions": [] } }
            },
            "security": { "allowlisted_endpoints": [] }
        }
    });
    let evaluator = PolicyEvaluator::embedded().map_err(|e| e.to_string())?;
    let decision = evaluator.evaluate_fail_closed(&policy_input);

    let outbox = OutboxRecord {
        event_id: event_id.clone(),
        tenant_id: DEFAULT_TENANT_ID.to_string(),
        org_id: DEFAULT_ORG_ID.to_string(),
        workspace_id: DEFAULT_WORKSPACE_ID.to_string(),
        environment: "local".to_string(),
        idempotency_key: format!("idem-{event_id}"),
        kind: "router.context.captured".to_string(),
        redaction_status: red.status.clone(),
        ttl_seconds: 900,
        payload_json: json!({ "slice": context_slice }).to_string(),
    };
    let _ = wal.enqueue_event(&outbox).map_err(|e| e.to_string())?;
    if !cache_hit && decision.allow {
        wal.cache_put(cache_key, context_slice.clone());
    }

    let audit_entry = json!({
        "audit_id": Uuid::now_v7().to_string(),
        "timestamp": Utc::now().to_rfc3339(),
        "tenant_id": DEFAULT_TENANT_ID,
        "org_id": DEFAULT_ORG_ID,
        "workspace_id": DEFAULT_WORKSPACE_ID,
        "environment": "local",
        "correlation_id": correlation_id,
        "actor": { "type": "pack", "id": "uinst-local" },
        "action_kind": "local.route",
        "autonomy_tier": req.requested_tier,
        "policy_decision": if decision.allow { "allow" } else { "deny" },
        "policy_rule_id": decision.reason,
        "redaction_digest": red.scanner_digest,
        "rollback_handle_id": rollback_handle_id,
        "cost_usd": 0.0,
        "outcome": if decision.allow { "success" } else { "blocked" }
    });
    let audit_entry_hash = wal
        .append_audit(DEFAULT_TENANT_ID, audit_entry)
        .map_err(|e| e.to_string())?;

    Ok(RouteOutcome {
        event_id,
        correlation_id,
        redaction_status: red.status,
        redacted_count: red.redacted_count,
        scanner_digest: red.scanner_digest,
        policy_allow: decision.allow,
        policy_reason: decision.reason,
        cache_hit,
        ast_focal_symbol: focal_symbol,
        context_slice,
        audit_entry_hash,
    })
}
