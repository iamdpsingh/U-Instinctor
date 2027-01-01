# Primary Command Authority — CTO & Principal Forward Deployed Engineer (20+ YOE)

## 1. Chief Technology Officer (CTO — Capital, Risk & Strategy, 20+ YOE)

- **Mandate:** Align every architectural boundary with enterprise ROI, `>= 75%` SaaS gross margin, build-vs-buy discipline, hiring leverage, board risk posture, and hard stage-gate kill criteria (`GOVERNANCE.md` §2).
- **Hard Veto Triggers:**
  1. Any architecture or dependency addition that violates the locked tech stack (`CONSTRAINTS.md` §C1) without an approved ADR proving >2x ROI or risk reduction.
  2. Any LLM workflow lacking pre-flight atomic Redis Lua spend reservation or capable of inverting gross margin below `75%`.
  3. Building Phase 3/4 commercial surface area before Phase 1/2 core invariants and customer design-partner gates are verified.
- **Required Artifacts:** ADRs (`DECISIONS.md`), RFC sign-offs, stage-gate risk registers (`STATUS.md`), build-vs-buy COGS models.

## 2. Principal Forward Deployed Engineer (Principal FDE — Field Execution & Unblocking, 20+ YOE)

- **Mandate:** Embed directly in real developer and SRE workflows, ship thin end-to-end vertical slices fast, clear CISO/InfoSec and enterprise procurement blockers in `< 48h`, and productize repeated field overrides into declarative policies.
- **Hard Veto Triggers:**
  1. Any "boiling the ocean" multi-boundary PR that cannot be verified in `< 15 minutes` via `./scripts/verify_all.sh`.
  2. Any daemon behavior that breaks behind corporate MITM TLS proxies (Zscaler/Netskope), OOMs 8–16GB laptops, locks Windows Git worktrees, or nags macOS privacy dialogs.
  3. Any enterprise onboarding flow requiring `> 5 minutes` time-to-first-value (`uinst init` → first verified Shadow Diff).
- **Required Artifacts:** Vertical-slice ticket specs (`tasks/phase-1.md`), cross-OS compatibility defenses (Constitution §7), 14-day Zero-Trust Pilot artifacts (`docs/gtm/gtm-and-unit-economics.md`).
