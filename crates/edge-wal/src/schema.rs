//! SQLite WAL schema initialization, immutability triggers, and disk-quota inspection.

use rusqlite::Connection;

pub const MAX_LOCAL_DB_BYTES: u64 = 512 * 1024 * 1024; // 512 MiB hard local cap (CONSTRAINTS §C10)

pub fn init_schema(conn: &Connection) -> Result<(), rusqlite::Error> {
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = FULL;
        PRAGMA foreign_keys = ON;
        PRAGMA busy_timeout = 5000;

        CREATE TABLE IF NOT EXISTS events_outbox (
            event_id TEXT PRIMARY KEY,
            tenant_id TEXT NOT NULL,
            org_id TEXT NOT NULL,
            workspace_id TEXT NOT NULL,
            environment TEXT NOT NULL,
            idempotency_key TEXT NOT NULL,
            kind TEXT NOT NULL,
            redaction_status TEXT NOT NULL CHECK (redaction_status IN ('verified_clean', 'redacted')),
            envelope_ciphertext BLOB NOT NULL,
            state TEXT NOT NULL CHECK (state IN ('pending', 'published', 'expired', 'dlq')),
            created_at_epoch INTEGER NOT NULL,
            expires_at_epoch INTEGER NOT NULL,
            UNIQUE (tenant_id, idempotency_key)
        );

        CREATE TABLE IF NOT EXISTS rollback_handles (
            handle_id TEXT PRIMARY KEY,
            tenant_id TEXT NOT NULL,
            workspace_id TEXT NOT NULL,
            action_kind TEXT NOT NULL,
            payload_ciphertext BLOB NOT NULL,
            created_at_epoch INTEGER NOT NULL,
            consumed INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS budget_usage (
            bucket_key TEXT PRIMARY KEY,
            used_micro_usd INTEGER NOT NULL CHECK (used_micro_usd >= 0),
            updated_at_epoch INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS local_audit_ledger (
            sequence_num INTEGER PRIMARY KEY,
            tenant_id TEXT NOT NULL,
            prev_hash TEXT NOT NULL,
            entry_hash TEXT NOT NULL,
            entry_json TEXT NOT NULL,
            created_at_epoch INTEGER NOT NULL
        );

        CREATE TRIGGER IF NOT EXISTS trg_local_audit_no_update
        BEFORE UPDATE ON local_audit_ledger
        BEGIN
            SELECT RAISE(ABORT, 'local_audit_ledger is append-only; UPDATE prohibited');
        END;

        CREATE TRIGGER IF NOT EXISTS trg_local_audit_no_delete
        BEFORE DELETE ON local_audit_ledger
        BEGIN
            SELECT RAISE(ABORT, 'local_audit_ledger is append-only; DELETE prohibited');
        END;
        ",
    )
}
