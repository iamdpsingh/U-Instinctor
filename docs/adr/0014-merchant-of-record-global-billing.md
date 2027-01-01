# ADR-0014: Merchant of Record Selection for Global SaaS Billing (Paddle vs. Lemon Squeezy)

- **Status:** Proposed (Final lock prior to Phase 5 Ticket `T5.3`)
- **Date:** 2026-12-30
- **Deciders:** CFO, CRO, General Counsel
- **Traces to:** Constitution §1.4, §9.7, [`../../tasks/phase-5.md`](../../tasks/phase-5.md) (`T5.3`)

## Context and Problem Statement

Selling Pro (\$24/mo), Team (\$59/seat/mo), and Enterprise (\$1,800+/mo) subscriptions globally triggers multi-jurisdiction sales tax, EU/UK VAT, and India GST compliance overhead from Day 1.

## Considered Options

1. **Paddle (Recommended Default):** Mature B2B invoicing, seat-quantity proration, PO/wire support for annual Enterprise contracts, and global tax remittance as Merchant of Record.
2. **Lemon Squeezy:** Fast indie self-serve checkout, lighter B2B enterprise invoicing features.
3. Direct Stripe Billing without MoR (rejected for Phase 1–5: pushes global VAT/GST registration burden onto founder).

## Decision Outcome

Lean **Option 1 (Paddle)** behind a narrow `BillingPort` webhook adapter (`<= 150 LOC`), subject to live sandbox webhook signature & India export-of-services payout verification before `T5.3`.

## Verification Artifact

- `STATUS.md` Uncertainty Ledger & [`../../tasks/phase-5.md`](../../tasks/phase-5.md) (`T5.3`).
