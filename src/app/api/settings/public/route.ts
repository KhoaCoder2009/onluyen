import { NextResponse } from "next/server";
import { isFreshRequest } from "@/lib/cache";
import { getSiteSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const settings = await getSiteSettings(isFreshRequest(request));
  return NextResponse.json({ settings });
}
