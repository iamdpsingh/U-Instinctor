//! `uinst` — Standalone Zero-Docker Local-First Reflex CLI & Local IPC Daemon (T1.8, ADR-0016).
#![forbid(unsafe_code)]

mod hardware;
mod ipc;
mod pipeline;

use clap::{Parser, Subcommand};
use edge_wal::MAX_LOCAL_DB_BYTES;
use pipeline::{open_local_wal, run_local_pipeline, RouteRequest, DEFAULT_TENANT_ID};
use serde_json::json;
use std::path::PathBuf;

#[derive(Debug, Parser)]
#[command(
    name = "uinst",
    version,
    about = "U-Instinctor Local-First Reflex CLI & Edge Daemon"
)]
struct Cli {
    /// Override state directory (defaults to ~/.uinst)
    #[arg(long, global = true)]
    state_dir: Option<PathBuf>,

    /// Emit machine-readable JSON output
    #[arg(long, global = true)]
    json: bool,

    #[command(subcommand)]
    command: Commands,
}

#[derive(Debug, Subcommand)]
enum Commands {
    /// Initialize local encrypted WAL, hardware tier profile, and audit chain
    Init {
        #[arg(long, default_value = "local")]
        mode: String,
    },
    /// Show hardware tier, local DB quota usage, outbox depth, and audit chain health
    Status,
    /// Execute local redact -> AST slice -> Rego policy -> WAL -> audit pipeline offline
    Route {
        #[arg(long)]
        text: String,
        #[arg(long)]
        file: Option<PathBuf>,
        #[arg(long, default_value_t = 1)]
        line: usize,
        #[arg(long)]
        lang: Option<String>,
        #[arg(long, default_value = "T1")]
        tier: String,
    },
    /// Audit ledger verification commands
    Audit {
        #[command(subcommand)]
        sub: AuditCmd,
    },
    /// Local exact cache maintenance
    Cache {
        #[command(subcommand)]
        sub: CacheCmd,
    },
    /// Start authenticated Unix Domain Socket IPC daemon (0600, never binds 0.0.0.0)
    Daemon,
}

#[derive(Debug, Subcommand)]
enum AuditCmd {
    Verify,
}

#[derive(Debug, Subcommand)]
enum CacheCmd {
    Flush,
}

fn resolve_state_dir(override_dir: Option<PathBuf>) -> PathBuf {
    if let Some(d) = override_dir {
        return d;
    }
    let home = std::env::var("HOME").unwrap_or_else(|_| ".".to_string());
    PathBuf::from(home).join(".uinst")
}

fn emit(as_json: bool, val: &serde_json::Value, human: &str) {
    if as_json {
        println!("{val}");
    } else {
        println!("{human}");
    }
}

#[tokio::main]
async fn main() -> Result<(), String> {
    let cli = Cli::parse();
    let state_dir = resolve_state_dir(cli.state_dir);

    match cli.command {
        Commands::Init { mode } => {
            let hw = hardware::detect_hardware();
            let mut wal = open_local_wal(&state_dir)?;
            let count = wal.verify_local_audit_chain().map_err(|e| e.to_string())?;
            if count == 0 {
                let _ = wal
                    .append_audit(
                        DEFAULT_TENANT_ID,
                        json!({
                            "audit_id": uuid::Uuid::now_v7().to_string(),
                            "timestamp": chrono::Utc::now().to_rfc3339(),
                            "tenant_id": DEFAULT_TENANT_ID,
                            "action_kind": "uinst.init",
                            "autonomy_tier": "T0",
                            "policy_decision": "allow",
                            "outcome": "success"
                        }),
                    )
                    .map_err(|e| e.to_string())?;
            }
            let payload = json!({
                "initialized": true,
                "mode": mode,
                "state_dir": state_dir,
                "hardware": hw,
            });
            emit(
                cli.json,
                &payload,
                &format!(
                    "uinst initialized (mode={mode}, hw_tier={}, local_slm={})",
                    hw.tier, hw.local_slm_enabled
                ),
            );
        }
        Commands::Status => {
            let hw = hardware::detect_hardware();
            let wal = open_local_wal(&state_dir)?;
            let verified_entries = wal.verify_local_audit_chain().map_err(|e| e.to_string())?;
            let pending = wal.pending_events(1000).map_err(|e| e.to_string())?.len();
            let db_bytes = wal.db_size_bytes();
            let payload = json!({
                "mode": "local",
                "hardware": hw,
                "audit_entries": verified_entries,
                "audit_chain_valid": true,
                "pending_outbox": pending,
                "db_bytes": db_bytes,
                "db_cap_bytes": MAX_LOCAL_DB_BYTES,
            });
            emit(
                cli.json,
                &payload,
                &format!(
                    "status=ok hw_tier={} audit_entries={} pending_outbox={} db_bytes={}",
                    hw.tier, verified_entries, pending, db_bytes
                ),
            );
        }
        Commands::Route {
            text,
            file,
            line,
            lang,
            tier,
        } => {
            let mut wal = open_local_wal(&state_dir)?;
            let out = run_local_pipeline(
                &mut wal,
                &RouteRequest {
                    raw_text: text,
                    language: lang,
                    source_file: file,
                    focus_line: line,
                    requested_tier: tier,
                },
            )?;
            let payload = serde_json::to_value(&out).map_err(|e| e.to_string())?;
            emit(
                cli.json,
                &payload,
                &format!(
                    "allow={} reason={} redaction={}({}) focal={:?} audit={}",
                    out.policy_allow,
                    out.policy_reason,
                    out.redaction_status,
                    out.redacted_count,
                    out.ast_focal_symbol,
                    &out.audit_entry_hash[..12]
                ),
            );
        }
        Commands::Audit {
            sub: AuditCmd::Verify,
        } => {
            let wal = open_local_wal(&state_dir)?;
            let entries = wal.verify_local_audit_chain().map_err(|e| e.to_string())?;
            let payload = json!({ "verified": true, "entries": entries });
            emit(
                cli.json,
                &payload,
                &format!("audit_chain=VALID entries={entries}"),
            );
        }
        Commands::Cache {
            sub: CacheCmd::Flush,
        } => {
            let wal = open_local_wal(&state_dir)?;
            wal.cache_flush();
            let payload = json!({ "flushed": true });
            emit(cli.json, &payload, "cache=flushed");
        }
        Commands::Daemon => {
            #[cfg(unix)]
            {
                let wal = open_local_wal(&state_dir)?;
                ipc::serve_unix(&state_dir, wal).await?;
            }
            #[cfg(not(unix))]
            {
                return Err(
                    "Unix socket daemon requires unix platform; Named Pipe support lands in T2.1"
                        .into(),
                );
            }
        }
    }
    Ok(())
}
