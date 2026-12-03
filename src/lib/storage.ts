import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ALLOWED_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/x-icon": "ico",
  "image/vnd.microsoft.icon": "ico",
  "image/svg+xml": "svg",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export function getUploadsDir(): string {
  const dir = path.join(process.cwd(), "data", "uploads");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export async function saveUploadedImage(file: File): Promise<{ url: string; filename: string }> {
  const ext = ALLOWED_MIME[file.type];
  if (!ext) {
    throw new Error("Định dạng tệp không được hỗ trợ. Chỉ chấp nhận PNG, JPG, WebP, GIF, ICO hoặc SVG.");
  }
  if (file.size > MAX_BYTES) {
    throw new Error("Dung lượng tệp vượt quá giới hạn 5 MB.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;

  // Optional Supabase Storage upload when configured
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (supabaseUrl && serviceKey) {
    const baseUrl = supabaseUrl.replace(/\/$/, "");
    const uploadEndpoint = `${baseUrl}/storage/v1/object/exam-media/${filename}`;
    const res = await fetch(uploadEndpoint, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": file.type,
        "x-upsert": "true",
      },
      body: buffer,
    });
    if (res.ok) {
      return {
        filename,
        url: `${baseUrl}/storage/v1/object/public/exam-media/${filename}`,
      };
    }
    console.error(
      `[ExamHub Storage] Supabase upload failed (${res.status}): ${await res.text().catch(() => "")}`
    );
  }

  const target = path.join(getUploadsDir(), filename);
  fs.writeFileSync(target, buffer);
  return {
    filename,
    url: `/api/uploads/${filename}`,
  };
}

export function getMimeFromFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase().slice(1);
  const map: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    gif: "image/gif",
    ico: "image/x-icon",
    svg: "image/svg+xml",
  };
  return map[ext] || "application/octet-stream";
}
