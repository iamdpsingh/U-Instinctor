export function buildJetStreamSubject(tenantId: string, pack: string): string;

export class HardenedDlq {
  constructor(options?: { nowFn?: () => number });
  quarantineEvent(event: Record<string, unknown>, reason: string): Record<string, unknown>;
  inspectAndReplay(idempotencyKey: string, policyInput: Record<string, unknown>): Record<string, unknown>;
}

export class JetStreamEventBus {
  dlq: HardenedDlq;
  constructor(options?: { burst?: number; ratePerSec?: number; dedupWindowMs?: number; nowFn?: () => number });
  publish(msg: {
    tenantId: string;
    workspaceId: string;
    pack: string;
    idempotencyKey: string;
    severity?: string;
    payload: unknown;
    ttlSeconds?: number;
  }): Record<string, unknown>;
  streamMessages(tenantId: string, pack: string): Array<Record<string, unknown>>;
}
