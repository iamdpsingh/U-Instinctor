# `tests/chaos/` — Fault-Injection & Resilience Verification Suite

> **Authority:** Constitution §2.4, §5.9, §8.3, §9.3 · **Tickets:** `T1.6`, `T3.4`, `T4.6`, `T6.3`

## Mandatory Chaos Scenarios & Pass Invariants

| Scenario ID | Injected Fault | Pass / Fail Invariant | Implementing Ticket |
| :--- | :--- | :--- | :---: |
| `CHAOS-01` | `SIGKILL` (`kill -9`) mid-write on `crates/edge-wal` SQLCipher WAL | `0` corrupted SQLite frames; `0` lost acked events; `0` duplicate replays post-restart | `T1.6` |
| `CHAOS-02` | Simultaneous `429` & `503` storm on Primary LLM Provider | Circuit opens in `< 5s`; secondary/local SLM fallback preserves `>= 99.95%` routing availability | `T3.3` |
| `CHAOS-03` | Recursive remediation feedback loop (T2 restart triggers 502 triggers restart) | `causation_depth > 3` drops chain (`loop.prevented`) + `300s` cooldown escalates 2nd trigger (`0` infinite loops) | `T4.6` |
| `CHAOS-04` | Post-remediation synthetic SLO probe fails during `POST_VERIFYING` | `COMPENSATING_ROLLBACK` executes pre-persisted `rollback_handle` in `< 30s` and pages human on-call | `T4.5` / `T4.6` |
| `CHAOS-05` | Poisoned expired DLQ batch replayed against live schema | Hardened 3-gate DLQ inspector blocks 100% of expired/unredacted/OPA-denied messages | `T3.4` / `T4.6` |
| `CHAOS-06` | Complete regional cloud cell blackout while developers work locally | Connected `uinst` laptops seamlessly drop to Mode 1 Local-First `T0/T1` in `< 2s` with `0` developer interruption | `T6.3` |
