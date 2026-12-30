import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { usdtRate } from "@/lib/server/crypto";
import { dbUrl } from "@/lib/server/db";
import { runSync, syncEvery } from "@/lib/server/sync";
import { retryWaitingLines } from "@/lib/server/orders";
import { purgeEvents } from "@/lib/server/stats";
import { askForReviews } from "@/lib/server/bot/notify";
import { notifyRestocks } from "@/lib/server/bot/restock";
import { dailyPricing } from "@/lib/server/pricing";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Supplier prices and stock, and the live Tether rate: called by the server cron (every 15 minutes), Vercel cron
 *  (vercel.json) or any external scheduler, with CRON_SECRET. Page visits call it too («?visit=1», see kickSync in
 *  lib/server/catalog.ts): then the sync only runs when the last one is older than SYNC_EVERY_MINUTES. */
export async function GET(req: Request) {
  // Closed unless CRON_SECRET is set (Vercel cron sends it as a Bearer token; any other scheduler can too).
  const secret = process.env.CRON_SECRET ?? "";
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  if (secret.length < 16 || got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbUrl()) return NextResponse.json({ error: "no_database" }, { status: 503 });
  // Pages never ask the exchanges themselves (it would fail their rebuild), so the rate is refreshed here.
  await usdtRate().catch(() => null);
  const visit = new URL(req.url).searchParams.has("visit");
  const summary = await runSync(visit ? "visit" : "cron", visit ? syncEvery() : 2);
  if (summary?.changes.length) revalidatePath("/", "layout");
  // Customers who asked the bot to tell them when an option is back in stock.
  const restocked = await notifyRestocks().catch((e) => { console.error("restock", e); return 0; });
  // Paid orders still waiting for a supplier: try again (e.g. after a wallet top-up) and alert about late ones.
  const late = visit ? 0 : await retryWaitingLines().catch((e) => { console.error("retry waiting lines", e); return 0; });
  // Visit statistics older than 90 days are dropped, so the table stays small.
  if (!visit) await purgeEvents().catch((e) => console.error("purge events", e));
  // Buyers whose order was delivered a few days ago are asked once, on Telegram, for a review.
  const asked = visit ? 0 : await askForReviews().catch((e) => { console.error("ask for reviews", e); return 0; });
  // Rival prices for smart pricing, once a day, and a Telegram alert when new price suggestions are waiting.
  const pricing = visit ? null : await dailyPricing().catch((e) => { console.error("pricing", e); return null; });
  return NextResponse.json({ ok: true, ran: !!summary, summary, late, asked, restocked, pricing }, { headers: { "cache-control": "no-store" } });
}
