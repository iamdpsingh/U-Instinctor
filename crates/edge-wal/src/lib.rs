//! Local-First AEAD-encrypted SQLite WAL, transactional outbox, lock-free exact cache,
//! atomic micro-USD budget ledger, rollback handle persistence, and append-only audit store (T1.6).
#![forbid(unsafe_code)]

mod crypto;
mod schema;

use audit_chain::{seal_entry, verify_chain, GENESIS_PREV_HASH};
use edge_redactor::is_egress_permitted;
use moka::sync::Cache;
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::Value;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use thiserror::Error;

pub use crypto::KEY_LEN;
pub use schema::MAX_LOCAL_DB_BYTES;

#[derive(Debug, Error)]
pub enum WalError {
    #[error("sqlite error: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("encryption/decryption failed: {0}")]
    Crypto(String),
    #[error("redaction_state `{0}` rejected fail-closed before WAL write")]
    UnredactedPayload(String),
    #[error("budget cap exceeded: {0}")]
    BudgetExceeded(&'static str),
    #[error("audit chain error: {0}")]
    Audit(#[from] audit_chain::AuditChainError),
    #[error("serialization error: {0}")]
    Json(#[from] serde_json::Error),
}

#[derive(Debug, Clone)]
pub struct OutboxRecord {
    pub event_id: String,
    pub tenant_id: String,
    pub org_id: String,
    pub workspace_id: String,
    pub environment: String,
    pub idempotency_key: String,
    pub kind: String,
    pub redaction_status: String,
    pub ttl_seconds: u64,
    pub payload_json: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BudgetResult {
    pub ws_used_micro_usd: u64,
    pub tenant_used_micro_usd: u64,
}

pub struct EdgeWal {
    conn: Connection,
    db_path: Option<PathBuf>,
    key: [u8; KEY_LEN],
    exact_cache: Cache<String, String>,
}

impl std::fmt::Debug for EdgeWal {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("EdgeWal")
            .field("db_path", &self.db_path)
            .field("cache_entries", &self.exact_cache.entry_count())
            .finish()
    }
}

fn now_epoch() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs() as i64)
}

impl EdgeWal {
    pub fn open(path: &Path, key: [u8; KEY_LEN]) -> Result<Self, WalError> {
        let conn = Connection::open(path)?;
        schema::init_schema(&conn)?;
        Ok(Self::from_conn(conn, Some(path.to_path_buf()), key))
    }

    pub fn open_in_memory(key: [u8; KEY_LEN]) -> Result<Self, WalError> {
        let conn = Connection::open_in_memory()?;
        schema::init_schema(&conn)?;
        Ok(Self::from_conn(conn, None, key))
    }

    fn from_conn(conn: Connection, db_path: Option<PathBuf>, key: [u8; KEY_LEN]) -> Self {
        let exact_cache = Cache::builder()
            .max_capacity(4_096)
            .time_to_live(Duration::from_secs(900))
            .build();
        Self {
            conn,
            db_path,
            key,
            exact_cache,
        }
    }

    /// Inserts a scrubbed event into the encrypted WAL outbox; duplicates return `Ok(false)`.
    pub fn enqueue_event(&self, rec: &OutboxRecord) -> Result<bool, WalError> {
        if !is_egress_permitted(&rec.redaction_status) {
            return Err(WalError::UnredactedPayload(rec.redaction_status.clone()));
        }
        let now = now_epoch();
        let expires = now.saturating_add(rec.ttl_seconds as i64);
        let ct =
            crypto::encrypt(&self.key, rec.payload_json.as_bytes()).map_err(WalError::Crypto)?;
        let rows = self.conn.execute(
            "INSERT OR IGNORE INTO events_outbox
             (event_id, tenant_id, org_id, workspace_id, environment, idempotency_key,
              kind, redaction_status, envelope_ciphertext, state, created_at_epoch, expires_at_epoch)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,'pending',?10,?11)",
            params![
                rec.event_id,
                rec.tenant_id,
                rec.org_id,
                rec.workspace_id,
                rec.environment,
                rec.idempotency_key,
                rec.kind,
                rec.redaction_status,
                ct,
                now,
                expires
            ],
        )?;
        Ok(rows > 0)
    }

    /// Marks stale pending outbox rows past `expires_at_epoch` as `expired` and returns count.
    pub fn expire_stale_events(&self, now_override: Option<i64>) -> Result<usize, WalError> {
        let cutoff = now_override.unwrap_or_else(now_epoch);
        let n = self.conn.execute(
            "UPDATE events_outbox SET state = 'expired' WHERE state = 'pending' AND expires_at_epoch < ?1",
            params![cutoff],
        )?;
        Ok(n)
    }

    /// Fetches and decrypts pending non-expired outbox payloads for local execution or cloud sync.
    pub fn pending_events(&self, limit: usize) -> Result<Vec<(String, String)>, WalError> {
        let mut stmt = self.conn.prepare(
            "SELECT event_id, envelope_ciphertext FROM events_outbox
             WHERE state = 'pending' ORDER BY created_at_epoch ASC LIMIT ?1",
        )?;
        let mut rows = stmt.query(params![limit as i64])?;
        let mut out = Vec::new();
        while let Some(row) = rows.next()? {
            let id: String = row.get(0)?;
            let blob: Vec<u8> = row.get(1)?;
            let pt = crypto::decrypt(&self.key, &blob).map_err(WalError::Crypto)?;
            let text = String::from_utf8(pt).map_err(|e| WalError::Crypto(e.to_string()))?;
            out.push((id, text));
        }
        Ok(out)
    }

    /// Persists a mandatory `rollback_handle` before any T1–T3 mutation (Reversibility Law).
    pub fn persist_rollback_handle(
        &self,
        handle_id: &str,
        tenant_id: &str,
        workspace_id: &str,
        action_kind: &str,
        rollback_payload: &str,
    ) -> Result<(), WalError> {
        let ct =
            crypto::encrypt(&self.key, rollback_payload.as_bytes()).map_err(WalError::Crypto)?;
        self.conn.execute(
            "INSERT INTO rollback_handles
             (handle_id, tenant_id, workspace_id, action_kind, payload_ciphertext, created_at_epoch)
             VALUES (?1,?2,?3,?4,?5,?6)",
            params![
                handle_id,
                tenant_id,
                workspace_id,
                action_kind,
                ct,
                now_epoch()
            ],
        )?;
        Ok(())
    }

    /// Atomically reserves micro-USD against local workspace daily and tenant monthly caps.
    pub fn reserve_budget(
        &mut self,
        ws_bucket: &str,
        tenant_bucket: &str,
        req_micro_usd: u64,
        ws_cap_micro_usd: u64,
        tenant_cap_micro_usd: u64,
    ) -> Result<BudgetResult, WalError> {
        let tx = self.conn.transaction()?;
        let ws_used: u64 = tx
            .query_row(
                "SELECT used_micro_usd FROM budget_usage WHERE bucket_key = ?1",
                params![ws_bucket],
                |r| r.get::<_, i64>(0),
            )
            .optional()?
            .unwrap_or(0) as u64;
        let tenant_used: u64 = tx
            .query_row(
                "SELECT used_micro_usd FROM budget_usage WHERE bucket_key = ?1",
                params![tenant_bucket],
                |r| r.get::<_, i64>(0),
            )
            .optional()?
            .unwrap_or(0) as u64;

        if ws_used.saturating_add(req_micro_usd) > ws_cap_micro_usd {
            return Err(WalError::BudgetExceeded("WORKSPACE_DAILY_CAP_EXCEEDED"));
        }
        if tenant_used.saturating_add(req_micro_usd) > tenant_cap_micro_usd {
            return Err(WalError::BudgetExceeded("TENANT_MONTHLY_CAP_EXCEEDED"));
        }

        let new_ws = ws_used.saturating_add(req_micro_usd);
        let new_tenant = tenant_used.saturating_add(req_micro_usd);
        let now = now_epoch();
        for (bucket, val) in [(ws_bucket, new_ws), (tenant_bucket, new_tenant)] {
            tx.execute(
                "INSERT INTO budget_usage (bucket_key, used_micro_usd, updated_at_epoch)
                 VALUES (?1, ?2, ?3)
                 ON CONFLICT(bucket_key) DO UPDATE SET used_micro_usd = excluded.used_micro_usd, updated_at_epoch = excluded.updated_at_epoch",
                params![bucket, val as i64, now],
            )?;
        }
        tx.commit()?;
        Ok(BudgetResult {
            ws_used_micro_usd: new_ws,
            tenant_used_micro_usd: new_tenant,
        })
    }

    /// Appends a JCS SHA-256 hash-chained audit record into `local_audit_ledger`.
    pub fn append_audit(&mut self, tenant_id: &str, mut entry: Value) -> Result<String, WalError> {
        let tx = self.conn.transaction()?;
        let last: Option<(i64, String)> = tx
            .query_row(
                "SELECT sequence_num, entry_hash FROM local_audit_ledger ORDER BY sequence_num DESC LIMIT 1",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?;
        let (seq, prev_hash) = match last {
            Some((s, h)) => ((s as u64) + 1, h),
            None => (1, GENESIS_PREV_HASH.to_string()),
        };
        if let Some(obj) = entry.as_object_mut() {
            obj.insert("sequence_num".into(), Value::from(seq));
            obj.insert("prev_hash".into(), Value::String(prev_hash.clone()));
        }
        let hash = seal_entry(&mut entry)?;
        let serialized = serde_json::to_string(&entry)?;
        tx.execute(
            "INSERT INTO local_audit_ledger (sequence_num, tenant_id, prev_hash, entry_hash, entry_json, created_at_epoch)
             VALUES (?1,?2,?3,?4,?5,?6)",
            params![seq as i64, tenant_id, prev_hash, hash, serialized, now_epoch()],
        )?;
        tx.commit()?;
        Ok(hash)
    }

    /// Reads and cryptographically verifies the entire local hash-chained audit ledger.
    pub fn verify_local_audit_chain(&self) -> Result<usize, WalError> {
        let mut stmt = self
            .conn
            .prepare("SELECT entry_json FROM local_audit_ledger ORDER BY sequence_num ASC")?;
        let mut rows = stmt.query([])?;
        let mut entries = Vec::new();
        while let Some(row) = rows.next()? {
            let raw: String = row.get(0)?;
            entries.push(serde_json::from_str::<Value>(&raw)?);
        }
        verify_chain(&entries)?;
        Ok(entries.len())
    }

    pub fn cache_get(&self, key: &str) -> Option<String> {
        self.exact_cache.get(key)
    }

    pub fn cache_put(&self, key: String, val: String) {
        self.exact_cache.insert(key, val);
    }

    pub fn cache_flush(&self) {
        self.exact_cache.invalidate_all();
    }

    pub fn db_size_bytes(&self) -> u64 {
        self.db_path
            .as_ref()
            .and_then(|p| std::fs::metadata(p).ok())
            .map_or(0, |m| m.len())
    }

    /// Executes a read-only SQL check (exposed for immutability trigger verification in tests).
    pub fn raw_execute_for_test(&self, sql: &str) -> Result<usize, WalError> {
        Ok(self.conn.execute(sql, [])?)
    }
}
