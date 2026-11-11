import { NextRequest, NextResponse } from "next/server";
import {
  attachAdminSessionCookie,
  checkLoginRateLimit,
  clearAdminSessionCookie,
  clearLoginFailures,
  createAdminSessionToken,
  getClientIp,
  isAdminPasswordConfigured,
  isRequestAdminAuthorized,
  recordLoginFailure,
  verifyAdminPassword,
} from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return NextResponse.json({
    authenticated: isRequestAdminAuthorized(req),
    passwordConfigured: isAdminPasswordConfigured(),
  });
}

export async function POST(req: NextRequest) {
  if (!isAdminPasswordConfigured()) {
    return NextResponse.json(
      {
        error:
          "ADMIN_PASSWORD is not configured on the server. Add ADMIN_PASSWORD to .env.local or Vercel Environment Variables.",
      },
      { status: 503 }
    );
  }

  const ip = getClientIp(req);
  const rate = checkLoginRateLimit(ip);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many failed login attempts. Try again in ${rate.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const password = typeof body?.password === "string" ? body.password : "";

  if (!verifyAdminPassword(password)) {
    recordLoginFailure(ip);
    return NextResponse.json(
      { error: "Invalid admin password." },
      { status: 401 }
    );
  }

  clearLoginFailures(ip);
  const token = createAdminSessionToken();
  if (!token) {
    return NextResponse.json(
      { error: "Failed to create admin session." },
      { status: 500 }
    );
  }

  const res = NextResponse.json({ authenticated: true });
  return attachAdminSessionCookie(res, token);
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  return clearAdminSessionCookie(res);
}
