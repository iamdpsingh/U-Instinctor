import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { validateContract } from "../src/generated/index.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(
  readFileSync(resolve(__dirname, "../../../tests/contract/fixtures/golden_v1.json"), "utf8"),
);

test("accepts all positive golden v1 contracts", () => {
  assert.equal(validateContract("InstinctEventV1", golden.valid_instinct_event).ok, true);
  assert.equal(validateContract("DevStderrFailedV1", golden.valid_instinct_event.payload).ok, true);
  assert.equal(validateContract("RouterContextCapturedV1", golden.valid_router_context).ok, true);
  assert.equal(validateContract("OpsWebhookAnomalyV1", golden.valid_ops_webhook_anomaly).ok, true);
  assert.equal(validateContract("AuditEntryV1", golden.valid_audit_entry_minimal_blueprint).ok, true);
  assert.equal(validateContract("AuditEntryV1", golden.valid_audit_entry_adr0007_extended).ok, true);
});

test("rejects unknown properties and missing tenancy fields fail-closed", () => {
  const bad = structuredClone(golden.valid_instinct_event);
  delete bad.tenancy.org_id;
  assert.equal(validateContract("InstinctEventV1", bad).ok, false);

  const extra = { ...golden.valid_router_context, unexpected: true };
  assert.equal(validateContract("RouterContextCapturedV1", extra).ok, false);
});
