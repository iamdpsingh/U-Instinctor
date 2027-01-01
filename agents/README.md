# `agents/` — Portable Multi-Agent System Library

A self-contained, schema-validated library of **13 elite, 20+ YOE specialist and runtime agents** designed for deterministic multi-agent orchestration inside **U-Instinctor** AND drop-in reuse across future commercial projects.

## Why Separate `agents/` from `.agents/`?

- **`.agents/`** holds *workspace-specific* Antigravity/Claude/Cursor rules, progressive-disclosure skills, and U-Instinctor SOPs.
- **`agents/`** is a **portable multi-agent package**: copy `agents/` + `scripts/validate_agents.py` into *any* new repository, bind your abstract `model_profile` catalog, and run a complete multi-agent Council + Engineering + Runtime squad with zero hardcoded vendor lock-in.

## Directory Layout

```text
agents/
├── README.md
├── registry.yaml                           # Master index of all packs & agents
├── schema/
│   ├── agent.schema.json                   # Draft 2020-12 contract for agent.yaml
│   ├── handoff.schema.json                 # Inter-agent task handoff envelope
│   └── council_verdict.schema.json         # Structured Council gate & hard-veto output
├── council/                                # 20+ YOE Executive, Legal, Scientific & GTM Governance Pack
│   ├── cto-fde-commander/
│   ├── executive-board-governor/
│   ├── legal-privacy-ciso-guardian/
│   ├── frontier-ai-chief-scientist/
│   └── gtm-revenue-architect/
├── engineering/                            # 20+ YOE Autonomous SDLC Delivery Pack (Portable to any repo)
│   ├── system-data-architect/
│   ├── principal-polyglot-implementer/
│   ├── aiml-agentic-engineer/
│   ├── security-owasp-auditor/
│   ├── qa-sre-verifier/
│   └── ux-cockpit-designer/
└── runtime-workers/                        # Bounded Action-Layer Workers inside U-Instinctor (OPA T0–T3)
    ├── dev-shadow-patcher/
    └── ops-rca-runbook-worker/
```

Every agent directory contains three mandatory artifacts enforced in CI (`agents.yml` / `scripts/validate_agents.py`):

1. `agent.yaml` — Capability profile, autonomy ceiling (`T0`–`T3`), allowed/denied tools, path boundaries, FinOps token/USD caps, and hard-stop rules.
2. `SYSTEM_PROMPT.md` — Hardened instruction contract with nonce-fenced untrusted-data handling and structured output rules.
3. `evals.yaml` — Golden evaluation suite (`happy_path`, `adversarial_injection`, `fail_closed_boundary`).

## Validation & Porting Command

```bash
python3 scripts/validate_agents.py
```
