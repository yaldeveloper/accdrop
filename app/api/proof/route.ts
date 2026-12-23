import { NextResponse } from "next/server";
import { proof } from "@/lib/server/proof";

/** The shop's measured track record (lib/server/proof.ts). Empty fields mean not enough data yet. */
export async function GET() {
  const v = await proof().catch(() => null);
  return NextResponse.json(v ?? {}, { headers: { "cache-control": "public, max-age=300" } });
}
