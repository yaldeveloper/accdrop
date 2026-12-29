import { revalidatePath } from "next/cache";
import { body, fail, json, route, withAdmin } from "@/lib/server/http";
import { applyPrices, pricingRows, readRivals, saveRule } from "@/lib/server/pricing";

export const maxDuration = 60;

/** Smart pricing: every option with its cost, our price, the cheapest rival and the suggested price. */
export const GET = route(async () => withAdmin(async () => json(await pricingRows())));

type Body = { action: "rule" | "apply" | "read"; key?: string; minProfit?: number | null; costUsd?: number | null; rivalPrice?: number | null; rivalNote?: string;
  items?: { key: string; price?: number }[] };
const num = (v: unknown) => (v === null || v === "" ? null : Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : undefined);

export const POST = route(async (req: Request) => withAdmin(async () => {
  const b = await body<Body>(req);
  if (b.action === "rule") {
    if (!b.key || !/^[\w-]+\|[\w-]+\|\w+$/.test(b.key)) return fail("bad_key");
    const r: Parameters<typeof saveRule>[1] = {};
    if ("minProfit" in b) { const v = num(b.minProfit); if (v === undefined) return fail("bad_value"); r.minProfit = v === null ? null : Math.round(v); }
    if ("costUsd" in b) { const v = num(b.costUsd); if (v === undefined) return fail("bad_value"); r.costUsd = v; }
    if ("rivalPrice" in b) { const v = num(b.rivalPrice); if (v === undefined) return fail("bad_value"); r.rivalPrice = v === null ? null : Math.round(v); }
    if (typeof b.rivalNote === "string") r.rivalNote = b.rivalNote.trim();
    await saveRule(b.key, r);
    return json(await pricingRows());
  }
  if (b.action === "apply") {
    const items = (b.items ?? []).filter((x) => x && typeof x.key === "string").slice(0, 200);
    if (!items.length) return fail("nothing");
    const done = await applyPrices(items);
    revalidatePath("/", "layout");
    return json({ done, ...(await pricingRows()) });
  }
  if (b.action === "read") {
    const read = await readRivals();
    return json({ read, ...(await pricingRows()) });
  }
  return fail("bad_action");
}));
