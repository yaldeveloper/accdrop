import { json, route, withAdmin } from "@/lib/server/http";
import { siteStats } from "@/lib/server/stats";

export const GET = route(async (req: Request) => withAdmin(async () => {
  const days = Number(new URL(req.url).searchParams.get("days")) || 7;
  return json(await siteStats(days));
}));
