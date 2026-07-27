import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/auth";
import { rateLimit } from "@/lib/rateLimit";

const PUBLIC_PATHS = ["/login", "/api/auth"];

export default auth(async (req: NextRequest & { auth?: unknown }) => {
  const { pathname } = req.nextUrl;

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (pathname.startsWith("/api/auth") || pathname === "/login") {
    const { allowed } = rateLimit(`auth:${ip}`, { capacity: 10, refillPerSecond: 0.2 });
    if (!allowed) {
      return new NextResponse("Too many requests", { status: 429 });
    }
  }

  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (isPublic) return NextResponse.next();

  if (!req.auth) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp)).*)"],
};
