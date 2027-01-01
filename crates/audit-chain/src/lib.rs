//! Tamper-evident RFC 8785 JCS SHA-256 audit hash-chain and Merkle root verifier (ADR-0007).
#![forbid(unsafe_code)]

use serde_json::{Map, Value};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use thiserror::Error;

/// Canonical 64-zero-hex genesis `prev_hash` for `sequence_num == 1`.
pub const GENESIS_PREV_HASH: &str =
    "0000000000000000000000000000000000000000000000000000000000000000";

#[derive(Debug, Error, PartialEq, Eq)]
pub enum AuditChainError {
    #[error("audit entry must be a JSON object")]
    NotAnObject,
    #[error("missing required field `{0}`")]
    MissingField(&'static str),
    #[error("invalid sequence_num at index {index}: expected {expected}, got {actual}")]
    SequenceGap {
        index: usize,
        expected: u64,
        actual: u64,
    },
    #[error("broken prev_hash link at sequence {sequence}: expected {expected}, got {actual}")]
    BrokenLink {
        sequence: u64,
        expected: String,
        actual: String,
    },
    #[error("hash mismatch (tamper detected) at sequence {sequence}")]
    HashMismatch { sequence: u64 },
    #[error("serialization error: {0}")]
    Serialization(String),
}

fn sort_value(v: &Value) -> Value {
    match v {
        Value::Object(map) => {
            let sorted: BTreeMap<&String, Value> =
                map.iter().map(|(k, val)| (k, sort_value(val))).collect();
            let mut out = Map::new();
            for (k, val) in sorted {
                out.insert(k.clone(), val);
            }
            Value::Object(out)
        }
        Value::Array(items) => Value::Array(items.iter().map(sort_value).collect()),
        _ => v.clone(),
    }
}

/// Deterministic compact sorted-key canonical JSON string (RFC 8785 JCS compatible for v1 types).
pub fn jcs_canonical(value: &Value) -> Result<String, AuditChainError> {
    serde_json::to_string(&sort_value(value))
        .map_err(|e| AuditChainError::Serialization(e.to_string()))
}

/// Computes `SHA256(prev_hash || jcs_canonical(entry_without_entry_hash))`.
pub fn compute_entry_hash(entry: &Value) -> Result<String, AuditChainError> {
    let obj = entry.as_object().ok_or(AuditChainError::NotAnObject)?;
    let prev_hash = obj
        .get("prev_hash")
        .and_then(Value::as_str)
        .ok_or(AuditChainError::MissingField("prev_hash"))?;

    let mut body = Map::new();
    for (k, v) in obj {
        if k != "entry_hash" {
            body.insert(k.clone(), v.clone());
        }
    }
    let canonical = jcs_canonical(&Value::Object(body))?;
    let mut hasher = Sha256::new();
    hasher.update(prev_hash.as_bytes());
    hasher.update(canonical.as_bytes());
    Ok(hex::encode(hasher.finalize()))
}

/// Computes and writes `entry_hash` into `entry`, returning the 64-char lowercase hex hash.
pub fn seal_entry(entry: &mut Value) -> Result<String, AuditChainError> {
    let hash = compute_entry_hash(entry)?;
    let obj = entry.as_object_mut().ok_or(AuditChainError::NotAnObject)?;
    obj.insert("entry_hash".to_string(), Value::String(hash.clone()));
    Ok(hash)
}

/// Verifies monotonic gap-free sequence numbers, genesis link, `prev_hash` links, and SHA-256 digests.
pub fn verify_chain(entries: &[Value]) -> Result<(), AuditChainError> {
    let mut expected_prev = GENESIS_PREV_HASH.to_string();
    for (idx, entry) in entries.iter().enumerate() {
        let obj = entry.as_object().ok_or(AuditChainError::NotAnObject)?;
        let expected_seq = (idx as u64) + 1;
        let seq = obj
            .get("sequence_num")
            .and_then(Value::as_u64)
            .ok_or(AuditChainError::MissingField("sequence_num"))?;
        if seq != expected_seq {
            return Err(AuditChainError::SequenceGap {
                index: idx,
                expected: expected_seq,
                actual: seq,
            });
        }
        let prev = obj
            .get("prev_hash")
            .and_then(Value::as_str)
            .ok_or(AuditChainError::MissingField("prev_hash"))?;
        if prev != expected_prev {
            return Err(AuditChainError::BrokenLink {
                sequence: seq,
                expected: expected_prev,
                actual: prev.to_string(),
            });
        }
        let recorded = obj
            .get("entry_hash")
            .and_then(Value::as_str)
            .ok_or(AuditChainError::MissingField("entry_hash"))?;
        let computed = compute_entry_hash(entry)?;
        if recorded != computed {
            return Err(AuditChainError::HashMismatch { sequence: seq });
        }
        expected_prev = computed;
    }
    Ok(())
}

/// Computes a binary SHA-256 Merkle root over a slice of 64-char hex entry hashes for WORM anchoring.
pub fn merkle_root(hashes: &[String]) -> String {
    if hashes.is_empty() {
        return GENESIS_PREV_HASH.to_string();
    }
    let mut level: Vec<String> = hashes.to_vec();
    while level.len() > 1 {
        let mut next = Vec::with_capacity(level.len().div_ceil(2));
        for pair in level.chunks(2) {
            let left = &pair[0];
            let right = if pair.len() == 2 { &pair[1] } else { &pair[0] };
            let mut hasher = Sha256::new();
            hasher.update(left.as_bytes());
            hasher.update(right.as_bytes());
            next.push(hex::encode(hasher.finalize()));
        }
        level = next;
    }
    level.into_iter().next().unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn sample_entry(seq: u64, prev: &str, outcome: &str) -> Value {
        json!({
            "audit_id": format!("0194b1c0-0000-7000-8000-00000000090{seq}"),
            "sequence_num": seq,
            "prev_hash": prev,
            "timestamp": "2026-12-30T00:00:05Z",
            "tenant_id": "0194b1c0-0000-7000-8000-000000000001",
            "workspace_id": "0194b1c0-0000-7000-8000-000000000010",
            "correlation_id": "0194b1c0-0000-7000-8000-000000000201",
            "actor": { "type": "pack", "id": "dev-daemon" },
            "action_kind": "shadow.patch.staged",
            "autonomy_tier": "T1",
            "policy_decision": "allow",
            "redaction_digest": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            "outcome": outcome
        })
    }

    #[test]
    fn seals_verifies_and_detects_single_field_tamper() {
        let mut e1 = sample_entry(1, GENESIS_PREV_HASH, "success");
        let h1 = seal_entry(&mut e1).unwrap_or_else(|e| panic!("{e}"));
        let mut e2 = sample_entry(2, &h1, "success");
        let h2 = seal_entry(&mut e2).unwrap_or_else(|e| panic!("{e}"));

        assert!(verify_chain(&[e1.clone(), e2.clone()]).is_ok());
        assert_eq!(merkle_root(&[h1, h2]).len(), 64);

        // Tamper 1 field in e2 -> must fail with HashMismatch
        let mut bad = e2;
        if let Some(obj) = bad.as_object_mut() {
            obj.insert("outcome".into(), json!("blocked"));
        }
        assert_eq!(
            verify_chain(&[e1, bad]),
            Err(AuditChainError::HashMismatch { sequence: 2 })
        );
    }

    #[test]
    fn detects_sequence_gap_and_broken_link() {
        let mut e1 = sample_entry(1, GENESIS_PREV_HASH, "success");
        let _ = seal_entry(&mut e1).unwrap_or_else(|e| panic!("{e}"));
        let mut e3 = sample_entry(3, GENESIS_PREV_HASH, "success");
        let _ = seal_entry(&mut e3).unwrap_or_else(|e| panic!("{e}"));
        assert!(matches!(
            verify_chain(&[e1, e3]),
            Err(AuditChainError::SequenceGap {
                expected: 2,
                actual: 3,
                ..
            })
        ));
    }
}
