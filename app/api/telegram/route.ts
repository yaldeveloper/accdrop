import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { dbUrl } from "@/lib/server/db";
import { handleUpdate, type Update } from "@/lib/server/bot";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Telegram's webhook for the shop bot (lib/server/bot). Telegram sends TELEGRAM_WEBHOOK_SECRET in a header, set when the
 *  webhook is registered (deploy/telegram-bot.sh). Always answers 200 once the secret is right, so a failing update is
 *  not sent again and again. */
export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";
  const got = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (secret.length < 16 || got.length !== secret.length || !timingSafeEqual(Buffer.from(got), Buffer.from(secret))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!dbUrl()) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const update = (await req.json().catch(() => null)) as Update | null;
  if (update) await handleUpdate(update).catch((e) => console.error("[bot] update", update.update_id, e));
  return NextResponse.json({ ok: true });
}
