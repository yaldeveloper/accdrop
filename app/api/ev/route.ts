import { headers } from "next/headers";
import { dbUrl } from "@/lib/server/db";
import { clientIp } from "@/lib/server/limit";
import { BOT, recordEvents } from "@/lib/server/stats";

export const dynamic = "force-dynamic";

// A light per-IP cap kept in memory (one server): counting must never cost a database write of its own. Mobile carriers
// put many phones behind one IP, so the cap is generous; a browser sends about one batch per page.
const seen = new Map<string, { start: number; n: number }>();
const MAX_PER_MIN = 120;

function allowed(ip: string) {
  const now = Date.now();
  if (seen.size > 5000) for (const [k, v] of seen) if (now - v.start > 60_000) seen.delete(k);
  const s = seen.get(ip);
  if (!s || now - s.start > 60_000) { seen.set(ip, { start: now, n: 1 }); return true; }
  return ++s.n <= (ip === "unknown" ? MAX_PER_MIN * 10 : MAX_PER_MIN);
}

/** Anonymous visit events from lib/analytics.ts, sent with navigator.sendBeacon. Always answers 204: the page never waits on it. */
export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  try {
    if (!dbUrl()) return done;
    const h = await headers();
    if (BOT.test(h.get("user-agent") ?? "") || !allowed(await clientIp())) return done;
    const raw = await req.text();
    if (raw.length > 8000) return done;
    await recordEvents(JSON.parse(raw));
  } catch (e) { console.error("ev", e); }
  return done;
}
