export interface AuditLogPayload {
  module: string;
  action: string;
  entityType?: string;
  entityId?: string | null;
  referenceNumber?: string | null;
  targetName?: string | null;
  details?: string | null;
}

export interface AuditLogEntry {
  id: string;
  created_at: string;
  actor_email: string;
  actor_name: string | null;
  actor_role: string | null;
  module: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  reference_number: string | null;
  target_name: string | null;
  details: string | null;
}

export async function recordAuditLog(payload: AuditLogPayload): Promise<void> {
  try {
    await fetch('/api/audit-trail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking audit logger
  }
}