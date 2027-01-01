export function budgetKeys(tenantId: string, workspaceId: string, now?: Date): { wsKey: string; tenantKey: string };
export function cooldownKey(tenantId: string, resourceId: string): string;
export const RESERVE_SHA: string;
export const RELEASE_SHA: string;

export class InMemoryRedisAdapter {
  subscribe(channel: string, fn: (msg: string) => void): () => void;
  publish(channel: string, msg: string): Promise<number>;
}

export class CloudPolicyEngine {
  killSwitchActive: boolean;
  constructor(options?: {
    redis?: unknown;
    opaUrl?: string | null;
    opaTimeoutMs?: number;
    onBudgetWarning?: (ev: Record<string, unknown>) => void;
  });
  reserveBudget(options: {
    tenantId: string;
    workspaceId: string;
    reserveMicroUsd: number;
    wsDailyCapMicroUsd: number;
    tenantMonthlyCapMicroUsd: number;
    wsTtlSec?: number;
    tenantTtlSec?: number;
  }): Promise<{ allowed: boolean; code: string; wsUsed: number; tenantUsed: number }>;
  releaseBudget(options: {
    tenantId: string;
    workspaceId: string;
    refundMicroUsd: number;
  }): Promise<{ released: boolean; code: string; wsUsed: number; tenantUsed: number }>;
  acquireCooldown(tenantId: string, resourceId: string, ttlSec?: number): Promise<boolean>;
  isCooldownActive(tenantId: string, resourceId: string): Promise<boolean>;
  setGlobalKillSwitch(active: boolean, reason?: string): Promise<{ killSwitchActive: boolean; reason: string }>;
  evaluateDecision(
    policyInput: Record<string, unknown>,
    options?: { tenantId?: string | null; resourceId?: string | null }
  ): Promise<{ allow: boolean; require_approval?: boolean; reason: string }>;
}
