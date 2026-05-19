import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { saveUploadFile } from "@/lib/upload";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ message: "请先登录。" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ message: "请选择要上传的文件。" }, { status: 400 });
  }

  try {
    const savedFile = await saveUploadFile(file);
    return NextResponse.json(savedFile);
  } catch (error) {
    const message = error instanceof Error ? error.message : "上传失败。";
    return NextResponse.json({ message }, { status: 400 });
  }
}
