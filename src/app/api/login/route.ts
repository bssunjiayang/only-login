import { NextResponse } from "next/server";
import { createSessionToken, sessionCookieOptions } from "@/lib/auth";
import { verifyUserPassword } from "@/lib/users";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;

  const email = body?.email?.trim().toLowerCase();
  const password = body?.password;

  if (!email || !password) {
    return NextResponse.json(
      { message: "请输入邮箱和密码。" },
      { status: 400 }
    );
  }

  const user = await verifyUserPassword(email, password);
  if (!user) {
    return NextResponse.json(
      { message: "账号或密码不正确。" },
      { status: 401 }
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    ...sessionCookieOptions(),
    value: createSessionToken(user)
  });

  return response;
}
