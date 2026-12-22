import { AuditLog } from '../models/AuditLog';

export interface AuditInput {
  actorId?: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
}

export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    await AuditLog.create(input);
  } catch {
    // Audit logging must never break the main business flow.
  }
}