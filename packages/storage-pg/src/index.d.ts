export interface TenancyContext {
  tenantId: string;
  orgId: string;
}

export function isValidUuid(value: unknown): boolean;
export function assertValidTenancy(tenancy: TenancyContext): void;
export function formatAuditPartitionName(date?: Date): string;
export function withTenantTransaction<T>(
  pool: { connect(): Promise<{ query(sql: string, params?: unknown[]): Promise<{ rows: unknown[]; rowCount: number }>; release(): void }> },
  tenancy: TenancyContext,
  fn: (tx: { query(sql: string, params?: unknown[]): Promise<{ rows: unknown[]; rowCount: number }> }) => Promise<T>
): Promise<T>;

export class TenantPgRepository {
  constructor(pool: unknown);
  insertOutboxEvent(tenancy: TenancyContext, row: Record<string, unknown>): Promise<unknown>;
  listUnpublishedOutbox(tenancy: TenancyContext, limit?: number): Promise<{ rows: unknown[]; rowCount: number }>;
  upsertSemanticCache(tenancy: TenancyContext, entry: Record<string, unknown>): Promise<unknown>;
  searchSemanticCache(tenancy: TenancyContext, query: Record<string, unknown>): Promise<{ rows: unknown[]; rowCount: number }>;
  appendAuditEntry(tenancy: TenancyContext, entry: Record<string, unknown>): Promise<unknown>;
  listAuditEntries(tenancy: TenancyContext): Promise<{ rows: unknown[]; rowCount: number }>;
}

export class InMemoryRlsPgPool {
  connect(role?: string): Promise<{ query(sql: string, params?: unknown[]): Promise<{ rows: unknown[]; rowCount: number }>; release(): void }>;
}
