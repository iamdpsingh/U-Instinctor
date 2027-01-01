---
name: pr-flow
description: Perform pre-commit self-review, traceability verification, Conventional Commit + DCO sign-off, and PR description drafting without pushing to remotes unless explicitly instructed.
---

# Skill: Local Branch, Self-Review & PR Preparation Flow

## When to Use

Invoke when implementation is complete and ready to commit locally on a feature branch for review.

## Procedure

1. **Branch Naming Check:** Ensure you are on `<type>/<ticket>-<slug>` (e.g., `feat/T1.3-edge-redactor`), never committing directly to `main`.
2. **Single-Boundary Diff Audit:**
   - Run `git status --short` and `git diff --stat`.
   - Confirm every modified file belongs to the single ticket boundary (+ `STATUS.md` / `CHANGELOG.md` / `DECISIONS.md` if applicable). Remove any stray scratch files or debug logs.
3. **Run Full Verification Gate:**
   - Run `./scripts/verify_all.sh`. Record exact pass counts.
   - Confirm zero hardcoded secrets, vendor model IDs, or broken relative markdown links.
4. **Commit Locally with Conventional Commit + DCO Sign-Off:**
   - Format: `<type>(<scope>): <imperative summary>` (`feat`, `fix`, `docs`, `test`, `ci`, `refactor`, `perf`, `security`, `chore`).
   - Include `Signed-off-by:` via `git commit -s`.
5. **Draft PR Metadata:**
   - Prepare PR summary matching `.github/PULL_REQUEST_TEMPLATE.md` (Ticket ID, Problem IDs `P01–P60`, SPEC `R-*` IDs, Council review notes, verification output, rollback plan).
   - **Hard Rule (`CONSTRAINTS.md` §C7):** Stop after local commit. **Never** execute `git push` or `gh pr create` unless the human owner explicitly instructs it in the active turn.
