import { execute, newId, nowIso, query } from "@/lib/db";

export async function createNotification(params: {
  userId: string;
  type?: string;
  title: string;
  content: string;
  linkUrl?: string | null;
}): Promise<void> {
  try {
    await execute(
      `INSERT INTO notifications (id, user_id, type, title, content, link_url, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        newId(),
        params.userId,
        params.type ?? "SYSTEM",
        params.title,
        params.content,
        params.linkUrl ?? null,
        false,
        nowIso(),
      ]
    );
  } catch (err) {
    console.error("Failed to create notification:", err);
  }
}

export async function notifyStudentsForExam(params: {
  examId: string;
  accessMode: string;
  type: string;
  title: string;
  content: string;
  linkUrl?: string | null;
}): Promise<void> {
  try {
    let userRows: { id: string }[] = [];
    if (params.accessMode === "ASSIGNED") {
      userRows = await query<{ id: string }>(
        `SELECT DISTINCT p.id
         FROM profiles p
         INNER JOIN exam_enrollments e ON (e.student_id = p.id OR (e.class_name IS NOT NULL AND e.class_name = p.class_name))
         WHERE e.exam_id = $1 AND p.role = 'STUDENT' AND p.status = 'ACTIVE'`,
        [params.examId]
      );
    } else {
      userRows = await query<{ id: string }>(
        `SELECT id FROM profiles WHERE role = 'STUDENT' AND status = 'ACTIVE'`
      );
    }

    const now = nowIso();
    for (const u of userRows) {
      await execute(
        `INSERT INTO notifications (id, user_id, type, title, content, link_url, is_read, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [newId(), u.id, params.type, params.title, params.content, params.linkUrl ?? null, false, now]
      );
    }
  } catch (err) {
    console.error("Failed to broadcast notifications:", err);
  }
}
