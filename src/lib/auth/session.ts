import { cookies } from "next/headers";
import { execute, newId, nowIso, queryOne } from "@/lib/db";
import { generateSecureToken, sha256Hex } from "@/lib/auth/password";
import { getOrLoad, invalidateCachePrefixes } from "@/lib/cache";
import type { AuthUser, UserRole, UserStatus } from "@/lib/types";

export const SESSION_COOKIE_NAME = "examhub_session";
const SESSION_TTL_DAYS = 7;

interface ProfileRow {
  id: string;
  student_code: string | null;
  full_name: string;
  email: string;
  role: UserRole;
  class_name: string | null;
  grade: string | null;
  avatar_url: string | null;
  status: UserStatus;
  created_at: string;
}

function mapProfile(row: ProfileRow): AuthUser {
  return {
    id: row.id,
    studentCode: row.student_code,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    className: row.class_name,
    grade: row.grade,
    avatarUrl: row.avatar_url,
    status: row.status,
    createdAt: row.created_at,
  };
}

export async function createAuthSession(
  userId: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<{ rawToken: string; expiresAt: string }> {
  const rawToken = generateSecureToken(32);
  const tokenHash = sha256Hex(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const expiresAt = expires.toISOString();

  await execute(
    `INSERT INTO auth_sessions (id, user_id, token_hash, ip_address, user_agent, expires_at, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      newId(),
      userId,
      tokenHash,
      meta?.ipAddress ?? null,
      meta?.userAgent ?? null,
      expiresAt,
      now.toISOString(),
    ]
  );

  return { rawToken, expiresAt };
}

export async function setSessionCookie(rawToken: string, expiresAt: string): Promise<void> {
  const cookieStore = await cookies();
  const useSecureCookie = Boolean(
    process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ||
      process.env.FORCE_SECURE_COOKIES === "true"
  );
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: useSecureCookie,
    expires: new Date(expiresAt),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = sha256Hex(rawToken);
  const row = await getOrLoad<
    (ProfileRow & { session_expires_at: string; revoked_at: string | null }) | null
  >(`auth:${tokenHash}`, 10_000, async () => {
    return queryOne<
      ProfileRow & { session_expires_at: string; revoked_at: string | null }
    >(
      `SELECT p.id, p.student_code, p.full_name, p.email, p.role, p.class_name, p.grade,
              p.avatar_url, p.status, p.created_at,
              s.expires_at AS session_expires_at, s.revoked_at
       FROM auth_sessions s
       INNER JOIN profiles p ON p.id = s.user_id
       WHERE s.token_hash = $1`,
      [tokenHash]
    );
  });

  if (!row) return null;
  if (row.revoked_at) return null;
  if (new Date(row.session_expires_at).getTime() <= Date.now()) return null;
  if (row.status !== "ACTIVE") return null;

  return mapProfile(row);
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = sha256Hex(rawToken);
    await execute(
      `UPDATE auth_sessions SET revoked_at = $1 WHERE token_hash = $2`,
      [nowIso(), tokenHash]
    );
    invalidateCachePrefixes([`auth:${tokenHash}`]);
  }
  await clearSessionCookie();
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await execute(
    `UPDATE auth_sessions SET revoked_at = $1 WHERE user_id = $2 AND revoked_at IS NULL`,
    [nowIso(), userId]
  );
  invalidateCachePrefixes(["auth:"]);
}
