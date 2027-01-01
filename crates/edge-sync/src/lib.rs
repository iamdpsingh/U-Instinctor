#![forbid(unsafe_code)]
//! Hybrid Edge-to-Cloud Leafnode WAL relay with TLS 1.3/mTLS config, expired-TTL protection,
//! and lossless monotonic checkpoints (`T3.4`, ADR-0016).

use std::collections::HashSet;

use edge_wal::{EdgeWal, WalError};
use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum SyncError {
    #[error("wal error: {0}")]
    Wal(#[from] WalError),
    #[error("invalid TLS/mTLS leafnode config: {0}")]
    InvalidTlsConfig(String),
    #[error("invalid NATS subject segment: {0}")]
    InvalidSubject(String),
    #[error("transport publish failed: {0}")]
    Transport(String),
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LeafnodeTlsConfig {
    pub endpoint: String,
    pub min_tls_version: String,
    pub require_mtls: bool,
    pub client_cert_path: Option<String>,
    pub client_key_path: Option<String>,
    pub ca_bundle_path: Option<String>,
}

impl LeafnodeTlsConfig {
    pub fn validate(&self) -> Result<(), SyncError> {
        if !self.endpoint.starts_with("tls://") && !self.endpoint.starts_with("nats+tls://") {
            return Err(SyncError::InvalidTlsConfig(
                "endpoint must use tls:// or nats+tls://".into(),
            ));
        }
        if self.min_tls_version != "1.3" {
            return Err(SyncError::InvalidTlsConfig(
                "min_tls_version must be 1.3".into(),
            ));
        }
        if self.require_mtls && (self.client_cert_path.is_none() || self.client_key_path.is_none())
        {
            return Err(SyncError::InvalidTlsConfig(
                "mTLS requires both client_cert_path and client_key_path".into(),
            ));
        }
        Ok(())
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OutboundFrame {
    pub subject: String,
    pub msg_id: String,
    pub payload_json: String,
}

pub trait LeafnodeTransport {
    fn publish(&mut self, frame: &OutboundFrame) -> Result<(), SyncError>;
}

pub fn build_subject(tenant_id: &str, pack: &str) -> Result<String, SyncError> {
    let valid = |s: &str| {
        !s.is_empty()
            && s.chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    };
    if !valid(tenant_id) || !valid(pack) {
        return Err(SyncError::InvalidSubject(format!("{tenant_id}.{pack}")));
    }
    Ok(format!("uinst.v1.{tenant_id}.{pack}"))
}

#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct SyncReport {
    pub expired_marked: usize,
    pub published: usize,
    pub skipped_already_acked: usize,
    pub checkpoint_seq: u64,
}

/// Lossless outbox relay streaming scrubbed WAL events over mTLS Leafnode with TTL expiry guard.
#[derive(Debug)]
pub struct EdgeSyncRelay {
    tls: LeafnodeTlsConfig,
    tenant_id: String,
    pack: String,
    acked_ids: HashSet<String>,
    checkpoint_seq: u64,
}

impl EdgeSyncRelay {
    pub fn new(
        tls: LeafnodeTlsConfig,
        tenant_id: impl Into<String>,
        pack: impl Into<String>,
    ) -> Result<Self, SyncError> {
        tls.validate()?;
        let tenant = tenant_id.into();
        let pack_name = pack.into();
        let _ = build_subject(&tenant, &pack_name)?;
        Ok(Self {
            tls,
            tenant_id: tenant,
            pack: pack_name,
            acked_ids: HashSet::new(),
            checkpoint_seq: 0,
        })
    }

    pub fn tls_config(&self) -> &LeafnodeTlsConfig {
        &self.tls
    }

    pub fn checkpoint_seq(&self) -> u64 {
        self.checkpoint_seq
    }

    /// Expires stale offline rows first, then publishes remaining un-acked rows in monotonic order.
    pub fn sync_batch<T: LeafnodeTransport>(
        &mut self,
        wal: &EdgeWal,
        transport: &mut T,
        batch_limit: usize,
        now_epoch_override: Option<i64>,
    ) -> Result<SyncReport, SyncError> {
        let expired_marked = wal.expire_stale_events(now_epoch_override)?;
        let pending = wal.pending_events(batch_limit.max(1))?;
        let subject = build_subject(&self.tenant_id, &self.pack)?;

        let mut report = SyncReport {
            expired_marked,
            published: 0,
            skipped_already_acked: 0,
            checkpoint_seq: self.checkpoint_seq,
        };

        for (event_id, payload_json) in pending {
            if self.acked_ids.contains(&event_id) {
                report.skipped_already_acked += 1;
                continue;
            }
            let frame = OutboundFrame {
                subject: subject.clone(),
                msg_id: event_id.clone(),
                payload_json,
            };
            transport.publish(&frame)?;
            self.acked_ids.insert(event_id);
            self.checkpoint_seq += 1;
            report.published += 1;
            report.checkpoint_seq = self.checkpoint_seq;
        }

        Ok(report)
    }
}
