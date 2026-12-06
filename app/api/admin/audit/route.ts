import { loadCatalog } from "@/lib/server/catalog";
import { json, route, withAdmin } from "@/lib/server/http";
import { auditReport } from "@/lib/server/sync";

export const dynamic = "force-dynamic";

/** Our catalogue against the KP AI and irMarket lists: counts, wrong or gone mappings, cost drift, unsold products. */
export const GET = route(async () => withAdmin(async () => { await loadCatalog(); return json(await auditReport()); }));
