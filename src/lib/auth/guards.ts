import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import type { AuthUser } from "@/lib/types";

export type ApiGuardResult =
  | { user: AuthUser; error: null }
  | { user: null; error: NextResponse };

export async function requireAuth(): Promise<ApiGuardResult> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Vui lòng đăng nhập để tiếp tục." },
        { status: 401 }
      ),
    };
  }
  if (user.status !== "ACTIVE") {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Tài khoản của bạn đã bị khóa hoặc vô hiệu hóa." },
        { status: 403 }
      ),
    };
  }
  return { user, error: null };
}

export async function requireAdmin(): Promise<ApiGuardResult> {
  const auth = await requireAuth();
  if (auth.error) return auth;
  if (auth.user.role !== "ADMIN") {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Bạn không có quyền truy cập khu vực quản trị." },
        { status: 403 }
      ),
    };
  }
  return auth;
}

export async function requireServerAuth(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireServerAdmin(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "ADMIN") {
    redirect("/?error=forbidden");
  }
  return user;
}
