import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { saveUploadedImage } from "@/lib/storage";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Vui lòng chọn tệp hình ảnh." }, { status: 400 });
    }
    const result = await saveUploadedImage(file);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Tải tệp lên thất bại." },
      { status: 400 }
    );
  }
}
