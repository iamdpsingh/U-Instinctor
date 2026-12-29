# U-Instinctor OPA Autonomy Policy (T0-T3)
# Authority: Constitution §5.6 + ADR-0005 (Deny-precedence single deterministic decision, Rego v1)
package uinstinctor.autonomy

import rego.v1

default decision := {
	"allow": false,
	"require_approval": false,
	"reason": "fail_closed_default",
}

valid_redaction_statuses := {"verified_clean", "redacted"}

# Priority-ordered deny conditions (lower priority number = reported first on multi-violation)
deny_candidates contains {"priority": 1, "reason": "global_kill_switch_active"} if {
	input.kill_switch_active == true
	input.requested_tier != "T0"
}

deny_candidates contains {"priority": 2, "reason": "redaction_unverified"} if {
	not input.event.redaction_state.status in valid_redaction_statuses
}

deny_candidates contains {"priority": 3, "reason": "causation_depth_exceeded"} if {
	input.event.causation_depth > input.policy.autonomy.max_causation_depth
}

deny_candidates contains {"priority": 4, "reason": "missing_rollback_handle"} if {
	input.requested_tier in {"T1", "T2", "T3"}
	not has_valid_rollback_handle
}

deny_candidates contains {"priority": 5, "reason": "tainted_unallowlisted_target"} if {
	input.tainted == true
	input.requested_tier in {"T1", "T2", "T3"}
	has_target_endpoint
	not input.target_endpoint in input.policy.security.allowlisted_endpoints
}

deny_candidates contains {"priority": 6, "reason": "cooldown_active"} if {
	input.requested_tier in {"T2", "T3"}
	input.cooldown_active == true
}

has_valid_rollback_handle if {
	is_string(input.rollback_handle_id)
	count(trim_space(input.rollback_handle_id)) > 0
}

has_target_endpoint if {
	is_string(input.target_endpoint)
	count(trim_space(input.target_endpoint)) > 0
}

min_deny_priority := min({c.priority | some c in deny_candidates})

primary_deny_reason := reason if {
	some c in deny_candidates
	c.priority == min_deny_priority
	reason := c.reason
}

# Single deterministic decision output (never raises eval_conflict_error)
decision := {
	"allow": false,
	"require_approval": false,
	"reason": primary_deny_reason,
} if {
	count(deny_candidates) > 0
}

decision := {
	"allow": true,
	"require_approval": false,
	"reason": "t0_observe_allowed",
} if {
	count(deny_candidates) == 0
	input.requested_tier == "T0"
}

decision := {
	"allow": true,
	"require_approval": false,
	"reason": "t1_shadow_allowed",
} if {
	count(deny_candidates) == 0
	input.requested_tier == "T1"
}

decision := {
	"allow": true,
	"require_approval": false,
	"reason": "t2_allowlisted_auto",
} if {
	count(deny_candidates) == 0
	input.requested_tier == "T2"
	input.action_name in input.policy.autonomy.packs["self-healing-ops"].allowed_t2_actions
}

decision := {
	"allow": false,
	"require_approval": true,
	"reason": "t3_human_approval_required",
} if {
	count(deny_candidates) == 0
	input.requested_tier == "T3"
	input.action_name in input.policy.autonomy.packs["self-healing-ops"].require_t3_approval_actions
}
