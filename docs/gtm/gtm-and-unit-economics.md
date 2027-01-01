# Go-To-Market, Unit Economics & Enterprise FDE Playbook

> **Owners:** CRO, CFO, Product Marketing Manager (PMM), Principal FDE, Account Executive (AE), Customer Success & RevOps
> **Consulted:** Founder, CEO, CTO

## 1. Category Positioning & ICP Wedges (PMM / CRO)

- **Category Narrative:** *Autonomous Reflex Infrastructure* — stop paying the **Prompt Tax** (developers copy-pasting stack traces across 5 tabs) and the **Alert Tax** (SREs paged at 3 AM for repeatable 5xx failures while ungoverned AI agents blow past cloud budgets).
- **Primary Wedge (Bottom-Up Land — Pro, \$24/mo anchor):** Senior/Staff IC developers, indie founders, and fast-moving agency leads running heavy polyglot monorepos who want zero-prompt compile-verified Shadow Fixes and unified multi-LLM routing without leaking secrets.
- **Expansion Wedge (Top-Down Expand — Team \$59/seat/mo & Enterprise \$1,500+/mo):** VPs of Engineering, CTOs, Heads of Platform/SRE, and CISOs at 25–1,000 engineer SaaS/fintech/enterprise companies triggered when `>= 3` developers in the same email domain adopt the open-core `uinst` CLI (Product-Qualified Account / PQA signal).

## 2. Unit Economics & `>= 75%` Gross Margin Model (CFO)

Every tier is structurally engineered with deterministic pre-flight guardrails so COGS cannot invert gross margin:

| Tier | List Price (USD) | Included Monthly Allowance | Modeled P75 COGS Breakdown | Modeled Gross Margin | Hard Margin Guardrail |
| :--- | :---: | :--- | :--- | :---: | :--- |
| **Free (Open-Core)** | `\$0` | Local CLI + BYOK only (0 hosted tokens) | `\$0.02` (release CDN / telemetry ping only) | N/A (CAC engine) | Zero hosted LLM egress without active paid PASETO token |
| **Pro** | `\$24 / mo` | `\$4.00` wholesale frontier token cap (~85% filtered by Stage 1/2 + 30% cache hit) | `\$3.20` tokens + `\$0.80` infra + `\$1.45` MoR fee = **`\$5.45`** | **77.3%** | Atomic Redis Lua cap at `\$4.00` wholesale; auto-downgrades to local SLM + heuristics at 100% |
| **Team** | `\$59 / seat / mo` (min 5 seats) | Pooled `\$10.00 / seat` wholesale compute/LLM cap + Ops Pack + 90d audit | `\$7.80` LLM/sandbox + `\$2.40` NATS/PG/OPA + `\$3.15` MoR = **`\$13.35`** | **77.4%** | Per-workspace daily + org monthly Lua caps; overage requires explicit `org_admin` opt-in billed at `1.6x` wholesale |
| **Enterprise** | `\$1,800+ / mo` annual commit | VPC/Edge runner, BYOK/KMS, SSO/SCIM, 1–7yr WORM audit | Dedicated NATS account + PG RLS/cell + S3 Object Lock = **`< \$350` base** (often BYOK LLM = \$0 token COGS) | **80%–88%** | Annual prepaid MSA; custom SLA & seat/event commits |

### Board Financial Gates (CFO / CEO)

- **Target Blended SaaS Gross Margin:** `>= 77%` (floor `75%`; hard pricing review if trailing-30d cohort drops `< 72%`).
- **CAC Payback Target:** `< 3 months` on self-serve Pro/Team PLG; `< 9 months` on AE/FDE-assisted Enterprise.
- **Net Dollar Retention (NDR) Target:** `>= 125%` driven by Pro → Team seat expansion + Self-Healing Ops pack activation.

## 3. Principal FDE 14-Day Enterprise Pilot & InfoSec Unblocking Playbook

Enterprise AI deals stall in InfoSec and procurement, not demos. Solutions/Field Engineers (FDEs) execute a standardized **14-Day Zero-Trust Pilot**:

| Days | Milestone | FDE Action | Buyer Proof Artifact |
| :--- | :--- | :--- | :--- |
| **D1–D2** | **InfoSec Fast-Clear** | Hand CISO the Apache-2.0 `apps/edge-agent` repo, [`SECURITY.md`](../../SECURITY.md), STRIDE threat model, OWASP 2026 matrix, and deploy in **VPC / Local BYOK T0-T1 mode** (zero customer code leaves their cloud/KMS) | Signed Pilot Security Waiver in 48h |
| **D3–D5** | **Baseline Replay** | Replay 7 days of historical CI failures + PagerDuty/webhook incidents through Stage 1–2 gate in T0 Observe-Only | Baseline report: `% alert noise collapsed` (target `>= 80%`) & `token spend saved` (target `>= 60%`) |
| **D6–D10** | **Shadow Mode Live** | Enable T1 Dev Daemon for 10 pilot engineers + 3 declarative T2 Ops runbooks (`webhook_retry`, `dlq_quarantine`, `cache_flush`) in staging | Live metric: `Compile@1 >= 95%`, Shadow Diff accept rate `>= 40%`, MTTR delta |
| **D11–D14** | **Audit & Commercial Close** | Run `uinst audit verify` live with Security Auditor + export WORM compliance bundle; present ROI calculator to CTO/CFO | Annual Enterprise Order Form close |

## 4. Competitive Battlecard Summary (PMM / AE)

| Competitor Class | Why They Fail Enterprise Scrutiny | U-Instinctor Wedge |
| :--- | :--- | :--- |
| **IDE Chat Assistants** | Require manual prompting ("Prompt Tax"); zero awareness of CI/webhook/ops incidents; no T2/T3 ops remediation | Zero-prompt ambient sensing + compile-verified detached worktree diffs + unified Ops spine |
| **Standalone LLM Gateways** | Dumb HTTP proxies; forward raw bloated context and unredacted secrets; no AST slicing or sandbox verification | Synchronous Rust edge redaction + `<= 25%` AST slicing + 3-stage deterministic noise gate |
| **Legacy AIOps / Alert Tools** | Group alerts via black-box ML without fixing root causes; zero code-level patch synthesis or cryptographic rollback | Closed-loop runbooks + bounded T1 Shadow PRs / T2 idempotent sagas with mandatory `rollback_handle` |
