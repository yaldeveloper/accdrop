import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { dbUrl } from "@/lib/server/db";
import { runSync } from "@/lib/server/sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Supplier prices and stock: called by Vercel cron (vercel.json) or any external scheduler, with CRON_SECRET. */
export async function GET(req: Request) {
  // Closed unless CRON_SECRET is set (Vercel cron sends it as a Bearer token; any other scheduler can too).
  const secret = process.env.CRON_SECRET ?? "";
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  if (secret.length < 16 || got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbUrl()) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const summary = await runSync("cron", 2);
  if (summary?.changes.length) revalidatePath("/", "layout");
  return NextResponse.json({ ok: true, ran: !!summary, summary }, { headers: { "cache-control": "no-store" } });
}
