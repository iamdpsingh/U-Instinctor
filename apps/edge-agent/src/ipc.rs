//! Authenticated Local IPC Server (Unix Domain Socket 0600, X-UInst-Token, never binds 0.0.0.0 — Constitution §5.7).

use crate::pipeline::{run_local_pipeline, RouteRequest};
use axum::{
    extract::State,
    http::{HeaderMap, StatusCode},
    routing::{get, post},
    Json, Router,
};
use edge_wal::EdgeWal;
use rand::RngCore;
use serde::Deserialize;
use serde_json::{json, Value};
use std::path::Path;
use std::sync::{Arc, Mutex};

#[derive(Clone)]
pub struct IpcState {
    pub token: String,
    pub wal: Arc<Mutex<EdgeWal>>,
}

#[derive(Debug, Deserialize)]
pub struct IngestPayload {
    pub text: String,
    pub tier: Option<String>,
}

fn check_token(headers: &HeaderMap, expected: &str) -> Result<(), StatusCode> {
    let provided = headers
        .get("x-uinst-token")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    if provided.len() == expected.len()
        && provided
            .bytes()
            .zip(expected.bytes())
            .fold(0u8, |acc, (a, b)| acc | (a ^ b))
            == 0
    {
        Ok(())
    } else {
        Err(StatusCode::UNAUTHORIZED)
    }
}

async fn health(
    State(state): State<IpcState>,
    headers: HeaderMap,
) -> Result<Json<Value>, StatusCode> {
    check_token(&headers, &state.token)?;
    Ok(Json(json!({ "status": "ok", "mode": "local_first" })))
}

async fn ingest(
    State(state): State<IpcState>,
    headers: HeaderMap,
    Json(body): Json<IngestPayload>,
) -> Result<Json<Value>, StatusCode> {
    check_token(&headers, &state.token)?;
    let mut wal = state
        .wal
        .lock()
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let req = RouteRequest {
        raw_text: body.text,
        language: None,
        source_file: None,
        focus_line: 1,
        requested_tier: body.tier.unwrap_or_else(|| "T1".to_string()),
    };
    let out = run_local_pipeline(&mut wal, &req).map_err(|_| StatusCode::BAD_REQUEST)?;
    Ok(Json(
        serde_json::to_value(out).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
    ))
}

async fn audit_verify(
    State(state): State<IpcState>,
    headers: HeaderMap,
) -> Result<Json<Value>, StatusCode> {
    check_token(&headers, &state.token)?;
    let wal = state
        .wal
        .lock()
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let count = wal
        .verify_local_audit_chain()
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(json!({ "verified": true, "entries": count })))
}

pub fn build_router(state: IpcState) -> Router {
    Router::new()
        .route("/v1/health", get(health))
        .route("/v1/events/ingest", post(ingest))
        .route("/v1/audit/verify", get(audit_verify))
        .with_state(state)
}

pub fn generate_ipc_token(run_dir: &Path) -> Result<String, String> {
    std::fs::create_dir_all(run_dir).map_err(|e| e.to_string())?;
    let mut buf = [0u8; 32];
    rand::rngs::OsRng.fill_bytes(&mut buf);
    let token = hex::encode(buf);
    let token_path = run_dir.join("ipc.token");
    std::fs::write(&token_path, &token).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&token_path, std::fs::Permissions::from_mode(0o600));
    }
    Ok(token)
}

#[cfg(unix)]
pub async fn serve_unix(state_dir: &Path, wal: EdgeWal) -> Result<(), String> {
    use std::os::unix::fs::PermissionsExt;
    let run_dir = state_dir.join("run");
    let token = generate_ipc_token(&run_dir)?;
    let sock_path = run_dir.join("edge.sock");
    if sock_path.exists() {
        let _ = std::fs::remove_file(&sock_path);
    }
    let listener = tokio::net::UnixListener::bind(&sock_path).map_err(|e| e.to_string())?;
    std::fs::set_permissions(&sock_path, std::fs::Permissions::from_mode(0o600))
        .map_err(|e| e.to_string())?;

    let app = build_router(IpcState {
        token,
        wal: Arc::new(Mutex::new(wal)),
    });
    axum::serve(listener, app)
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await
        .map_err(|e| e.to_string())
}
