# Operational Runbooks (`docs/runbooks/`)

| Runbook | Primary Owner | Scope |
| :--- | :--- | :--- |
| [incident-response.md](./incident-response.md) | CISO, COO, SRE | SEV1–SEV4 classification, `< 1s` Global Kill Switch, secret-leak & cross-tenant containment, breach clocks |
| [disaster-recovery-and-dlq-replay.md](./disaster-recovery-and-dlq-replay.md) | SRE, Data Engineer | Regional cell blackout (`RPO=0 / RTO<60s`), Mode-1 Local-First edge continuity, 3-gate hardened DLQ replay, KMS crypto-shred |
| [local-hybrid-cloud-deployment.md](./local-hybrid-cloud-deployment.md) | Principal FDE, DevOps | Operator guide for Mode 1 Local laptop, Mode 2 Customer-VPC / Air-Gapped Runner, and Mode 3 Regional SaaS Cell |
| [postmortem-template.md](./postmortem-template.md) | SRE, QA/SDET | Mandatory 5-business-day blameless PIR template requiring a permanent CI regression test |
