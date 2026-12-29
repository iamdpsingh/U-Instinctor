package uinstinctor.autonomy_test

import data.uinstinctor.autonomy
import rego.v1

base_policy := {
	"autonomy": {
		"max_causation_depth": 3,
		"packs": {"self-healing-ops": {
			"allowed_t2_actions": ["webhook_retry", "cache_flush", "fallback_route_switch", "dlq_quarantine"],
			"require_t3_approval_actions": ["db_rollback", "traffic_cutover", "service_scale"],
		}},
	},
	"security": {"allowlisted_endpoints": [
		"https://api.internal.example.com/webhooks/retry",
		"https://fallback.internal.example.com/ingest",
	]},
}

base_event := {
	"causation_depth": 1,
	"redaction_state": {"status": "verified_clean"},
}

test_t0_observe_allowed if {
	res := autonomy.decision with input as {
		"requested_tier": "T0",
		"event": base_event,
		"policy": base_policy,
	}
	res == {"allow": true, "require_approval": false, "reason": "t0_observe_allowed"}
}

test_t1_shadow_requires_rollback_handle if {
	denied := autonomy.decision with input as {
		"requested_tier": "T1",
		"rollback_handle_id": "",
		"event": base_event,
		"policy": base_policy,
	}
	denied == {"allow": false, "require_approval": false, "reason": "missing_rollback_handle"}

	allowed := autonomy.decision with input as {
		"requested_tier": "T1",
		"rollback_handle_id": "git-stash-001",
		"event": base_event,
		"policy": base_policy,
	}
	allowed == {"allow": true, "require_approval": false, "reason": "t1_shadow_allowed"}
}

test_t2_allowlisted_auto_and_unallowlisted_fail_closed if {
	ok := autonomy.decision with input as {
		"requested_tier": "T2",
		"action_name": "webhook_retry",
		"rollback_handle_id": "saga-rb-01",
		"cooldown_active": false,
		"tainted": true,
		"target_endpoint": "https://api.internal.example.com/webhooks/retry",
		"event": base_event,
		"policy": base_policy,
	}
	ok == {"allow": true, "require_approval": false, "reason": "t2_allowlisted_auto"}

	unknown_action := autonomy.decision with input as {
		"requested_tier": "T2",
		"action_name": "drop_database",
		"rollback_handle_id": "saga-rb-02",
		"cooldown_active": false,
		"tainted": false,
		"event": base_event,
		"policy": base_policy,
	}
	unknown_action == {"allow": false, "require_approval": false, "reason": "fail_closed_default"}
}

test_tainted_unallowlisted_target_blocked if {
	res := autonomy.decision with input as {
		"requested_tier": "T2",
		"action_name": "webhook_retry",
		"rollback_handle_id": "saga-rb-03",
		"cooldown_active": false,
		"tainted": true,
		"target_endpoint": "https://evil.attacker.invalid/exfil",
		"event": base_event,
		"policy": base_policy,
	}
	res == {"allow": false, "require_approval": false, "reason": "tainted_unallowlisted_target"}
}

test_t2_omitted_cooldown_or_config_drift_fails_closed if {
	missing_cooldown := autonomy.decision with input as {
		"requested_tier": "T2",
		"action_name": "cache_flush",
		"rollback_handle_id": "saga-rb-04",
		"tainted": false,
		"event": base_event,
		"policy": base_policy,
	}
	missing_cooldown == {"allow": false, "require_approval": false, "reason": "missing_cooldown_state"}

	drifted := autonomy.decision with input as {
		"requested_tier": "T2",
		"action_name": "cache_flush",
		"rollback_handle_id": "saga-rb-05",
		"cooldown_active": false,
		"tainted": false,
		"config_drifted": true,
		"event": base_event,
		"policy": base_policy,
	}
	drifted == {"allow": false, "require_approval": false, "reason": "config_drift_detected"}
}

test_t3_requires_human_approval_and_honors_cooldown if {
	gate := autonomy.decision with input as {
		"requested_tier": "T3",
		"action_name": "db_rollback",
		"rollback_handle_id": "snap-001",
		"cooldown_active": false,
		"tainted": false,
		"event": base_event,
		"policy": base_policy,
	}
	gate == {"allow": false, "require_approval": true, "reason": "t3_human_approval_required"}

	cooled := autonomy.decision with input as {
		"requested_tier": "T3",
		"action_name": "db_rollback",
		"rollback_handle_id": "snap-001",
		"cooldown_active": true,
		"tainted": false,
		"event": base_event,
		"policy": base_policy,
	}
	cooled == {"allow": false, "require_approval": false, "reason": "cooldown_active"}
}

test_multi_violation_no_conflict_error_deterministic_priority if {
	res := autonomy.decision with input as {
		"requested_tier": "T2",
		"action_name": "webhook_retry",
		"rollback_handle_id": null,
		"cooldown_active": true,
		"tainted": false,
		"event": {
			"causation_depth": 5,
			"redaction_state": {"status": "unverified"},
		},
		"policy": base_policy,
	}
	res == {"allow": false, "require_approval": false, "reason": "redaction_unverified"}
}

test_global_kill_switch_drops_mutations_but_allows_t0 if {
	blocked := autonomy.decision with input as {
		"kill_switch_active": true,
		"requested_tier": "T2",
		"action_name": "cache_flush",
		"rollback_handle_id": "rb-9",
		"cooldown_active": false,
		"tainted": false,
		"event": base_event,
		"policy": base_policy,
	}
	blocked == {"allow": false, "require_approval": false, "reason": "global_kill_switch_active"}

	t0_ok := autonomy.decision with input as {
		"kill_switch_active": true,
		"requested_tier": "T0",
		"event": base_event,
		"policy": base_policy,
	}
	t0_ok == {"allow": true, "require_approval": false, "reason": "t0_observe_allowed"}
}
