import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUploadContentType, readUploadFile } from "@/lib/upload";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    filename: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ message: "请先登录。" }, { status: 401 });
  }

  const { filename } = await context.params;

  try {
    const file = await readUploadFile(filename);
    return new NextResponse(file, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": getUploadContentType(filename)
      }
    });
  } catch {
    return NextResponse.json({ message: "文件不存在。" }, { status: 404 });
  }
}
