export const MAX_TTL_SECONDS: number;
export function generateEd25519KeyPair(): { publicKey: unknown; privateKey: unknown };
export function signPasetoV4Public(claims: Record<string, unknown>, privateKey: unknown, opts?: Record<string, unknown>): string;
export function verifyPasetoV4Public(token: string, publicKey: unknown, opts?: Record<string, unknown>): Record<string, unknown>;
export function problemDetails(opts: Record<string, unknown>): Record<string, unknown>;
export class IdempotencyStore {}
export class UsageMeter {}
export function createControlPlaneServer(opts?: Record<string, unknown>): Record<string, unknown>;
