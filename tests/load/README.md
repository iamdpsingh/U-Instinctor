# `tests/load/` — Burst Shedding, Latency SLO & FinOps Spend-Cap Stress Suite

> **Authority:** Constitution §1.8, §8.3, §9.3 · **Tickets:** `T3.2`, `T6.2`

## Mandatory Load & FinOps Benchmarks

| Benchmark ID | Workload Profile | Hard Pass Gate | Implementing Ticket |
| :--- | :--- | :--- | :---: |
| `LOAD-01` | `1,000 events/sec` multi-workspace burst (mix of `debug`, `info`, `warn`, `error`, `critical`) | Token-bucket (`burst=100`, `20/s`) sheds low severity cleanly with **`0` dropped `critical` events** | `T6.2` |
| `LOAD-02` | 100 concurrent workers hammering `reserve_budget.lua` against a `\$25.00` daily workspace cap | Total reserved micro-USD **`<= 25,000,000` (`0` micro-USD overrun)**; 100% downgrade to local triage at cap | `T3.2` / `T6.2` |
| `LOAD-03` | 16 KiB stack-trace stream through `crates/edge-redactor` + embedded Rego v1 | Redaction `p95 < 5 ms` (full edge gate `p95 < 50 ms`, `p99 < 120 ms`); Rego `p95 < 1 ms` | `T1.3` / `T1.5` |
| `LOAD-04` | Recurring build/webhook error skew (`70/30` Zipf distribution) against exact + `pgvector` HNSW cache | Cache hit rate `>= 30%`; `0` cross-tenant hits; semantic lookup `p95 < 15 ms` | `T3.3` / `T6.2` |
