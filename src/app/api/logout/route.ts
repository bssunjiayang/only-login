import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { sessionCookieOptions } from "@/lib/auth";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const protocol = request.headers.get("x-forwarded-proto") ?? "http";
  const baseUrl = origin ?? (host ? `${protocol}://${host}` : request.url);
  const response = NextResponse.redirect(new URL("/", baseUrl), 303);
  response.cookies.set({
    ...sessionCookieOptions(),
    value: "",
    maxAge: 0
  });

  return response;
}

export async function GET() {
  redirect("/");
}
