// Runs before every API request: blocks cross-site writes (CSRF) and keeps search engines out of private pages.
import { NextResponse, type NextRequest } from "next/server";

/** Called by outside services, not by our pages: they authenticate with a signature or a secret instead. */
const WEBHOOKS = ["/api/pay/crypto", "/api/supplier/cr", "/api/cron/", "/api/telegram"];
const WRITE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/api/") && WRITE.has(req.method) && !WEBHOOKS.some((w) => pathname.startsWith(w))) {
    const origin = req.headers.get("origin");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    const site = req.headers.get("sec-fetch-site");
    let sameOrigin = !origin;
    try { if (origin) sameOrigin = new URL(origin).host === host; } catch { sameOrigin = false; }
    if (!sameOrigin || site === "cross-site") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const res = NextResponse.next();
  if (pathname.startsWith("/admin") || pathname.startsWith("/account") || pathname.startsWith("/orders")) res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}

export const config = { matcher: ["/api/:path*", "/admin/:path*", "/account/:path*", "/orders/:path*"] };
