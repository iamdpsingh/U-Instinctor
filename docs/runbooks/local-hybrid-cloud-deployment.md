# Deployment Playbook: Mode 1 (Local-First), Mode 2 (Hybrid VPC) & Mode 3 (Cloud Cell)

> **Owners:** Principal FDE, DevOps / Platform Lead
> **Authority:** [`../../PLAN.md`](../../PLAN.md) §1.1, [`../adr/0016-local-first-hybrid-vpc-and-cloud-cell-topologies.md`](../adr/0016-local-first-hybrid-vpc-and-cloud-cell-topologies.md)

## Mode 1 — Local-First Standalone (`local` — Default, Zero Docker, `< 5 min` TTFV)

- **Who:** Individual developers, OSS evaluators, air-gapped laptops, Pro offline/BYOK users.
- **Prerequisites:** **None** (single static `< 20 MB` `uinst` binary; optional local Ollama/llama.cpp or BYOK API key in OS Keychain).
- **Bootstrap:**
  1. `uinst init --mode local` → auto-detects hardware tier (`Tier L <12GB`, `Tier M 12–24GB`, `Tier H 32GB+`), initializes encrypted `~/.uinst/state.db` (SQLCipher WAL), writes `~/.uinst/run/ipc.token` (`0600`), and binds Unix socket `~/.uinst/run/edge.sock` (`0600`) or Windows Named Pipe.
  2. Corporate MITM proxy CAs (Zscaler/Netskope) load automatically from the native OS trust store via `rustls-platform-verifier`.
  3. Install VS Code extension → auto-connects over local IPC. Zero cloud account required.

## Mode 2 — Hybrid Customer-VPC / Enterprise Edge (`hybrid` — Zero Code Egress)

- **Who:** Regulated fintech, healthcare, defense, and mid-market/enterprise teams (`Team` / `Enterprise`).
- **Guarantee:** Raw source code, Git worktrees, build sandboxes, and secrets remain **100% inside the laptop or customer VPC** (`infra/hybrid-vpc/`).
- **Bootstrap:**
  1. Deploy customer-VPC runner via Helm (`helm upgrade --install uinst-vpc ./infra/hybrid-vpc/helm`) with optional internal `vLLM` endpoint and KMS ARN.
  2. Configure outbound TLS 1.3 / mTLS NATS Leafnode syncing strictly scrubbed CloudEvents metadata, PASETO v4 capability tokens (`TTL <= 15m`), shared YAML runbooks, and JCS audit hashes to the tenant's pinned regional Control Plane cell (or disable Leafnode entirely for **100% air-gapped VPC** operation).

## Mode 3 — Multi-Tenant Cloud Regional Cell (`cloud` — `us-east | eu-central | ap-south`)

- **Who:** SaaS Control Plane operators (`infra/terraform/`).
- **Topology per Cell:** Fastify 5 API + `@uinst/native-core` (`napi-rs`), PG16 primary + sync standby (`FORCE RLS` + `pgvector` HNSW), Redis 7 Cluster (`{tenant_id}` hash tags), NATS JetStream R3, OPA 1.0 bundle server, Firecracker microVM pool (`egress: deny_all`), Credential-Injection Proxy, and S3 Object Lock / GCS Bucket Lock WORM archive.
- **Release Rollout:** Enforce `5%` (24h, `>= 500` events) → `25%` → `100%` canary promotion per [`../ai/eval-spec.md`](../ai/eval-spec.md) §4.
