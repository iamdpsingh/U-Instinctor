.PHONY: help verify toolchains test-docs test-agents test-contracts test-security test-evals infra-up infra-down

help: ## List standard developer & CI commands
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}'

verify: ## Run the single-command deterministic repository & CI gate
	./scripts/verify_all.sh

toolchains: ## Check local build toolchains (pass ARGS=--install to install missing Rust/pnpm/OPA)
	./scripts/bootstrap_toolchains.sh $(ARGS)

test-docs: ## Verify all required governance docs, ADRs, RFCs & internal links
	python3 scripts/validate_docs.py

test-agents: ## Validate portable agents/, .agents/ skills/roles/workflows & GitHub workflow security
	python3 scripts/validate_agents.py

test-contracts: ## Validate Draft 2020-12 JSON Schemas, policies, runbooks, model catalog & golden fixtures
	python3 tests/contract/test_schemas.py

test-security: ## Verify SQL FORCE RLS, Rego v1, Redis Lua hash-tags, 300-LOC anti-bloat & JCS audit chain
	python3 tests/security/test_static_invariants.py
	python3 tests/security/test_policy_and_budget_logic.py

test-evals: ## Run offline stratified golden dataset & ECE <= 0.03 calibration gate
	python3 tests/evals/run_evals.py

infra-up: ## Start loopback-only local dev infrastructure (PG16+pgvector, Redis7, NATS, OPA 1.0) for Phase 3+ cloud work
	docker compose -f docker-compose.dev.yml up -d

infra-down: ## Stop local dev infrastructure containers
	docker compose -f docker-compose.dev.yml down
