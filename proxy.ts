// Runs before every API request: blocks cross-site writes (CSRF), keeps search engines out of private pages and moves old category links.
import { NextResponse, type NextRequest } from "next/server";
import { SHELF_PAGES } from "@/lib/shelf-pages";

/** Called by outside services, not by our pages: they authenticate with a signature or a secret instead. */
const WEBHOOKS = ["/api/pay/crypto", "/api/supplier/cr", "/api/cron/", "/api/telegram"];
const WRITE = new Set(["POST", "PUT", "PATCH", "DELETE"]);
/** Categories with a landing page. lib/shelf-pages.ts holds only copy, so the proxy stays free of the catalog. */
const LANDING = new Set(Object.keys(SHELF_PAGES));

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
  // A category used to be a filter (/services?c=ai); it now has a page of its own (/services/ai), which search engines should index.
  if (pathname === "/services") {
    const c = req.nextUrl.searchParams.get("c"), shelf = c === "work" ? "soft" : c;
    if (shelf && LANDING.has(shelf) && [...req.nextUrl.searchParams.keys()].every((k) => k === "c")) {
      return NextResponse.redirect(new URL(`/services/${shelf}`, req.url), 308);
    }
    return NextResponse.next();
  }
  const res = NextResponse.next();
  if (pathname.startsWith("/admin") || pathname.startsWith("/account") || pathname.startsWith("/orders")) res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}

export const config = { matcher: ["/api/:path*", "/admin/:path*", "/account/:path*", "/orders/:path*", "/services"] };
