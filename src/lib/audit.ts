import { execute, newId, nowIso, toJsonParam } from "@/lib/db";

export async function logAuditEvent(params: {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
}): Promise<void> {
  try {
    await execute(
      `INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, ip_address, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        newId(),
        params.actorId,
        params.action,
        params.entityType,
        params.entityId ?? null,
        toJsonParam(params.metadata ?? null),
        params.ipAddress ?? null,
        nowIso(),
      ]
    );
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}
