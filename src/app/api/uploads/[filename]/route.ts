import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getMimeFromFilename, getUploadsDir } from "@/lib/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!/^[a-zA-Z0-9._-]+$/.test(filename) || filename.includes("..")) {
    return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
  }

  const filePath = path.join(getUploadsDir(), filename);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const buffer = fs.readFileSync(filePath);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": getMimeFromFilename(filename),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
