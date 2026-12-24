import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

/** Private and per-visitor pages stay out of search; filtered and sorted lists are left to their canonical page. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: "*", allow: ["/", "/og/"],
      disallow: ["/admin", "/api/", "/account", "/checkout", "/orders", "/login", "/*?*sort=", "/*?*min=", "/*?*max=", "/*?*stock=", "/*?*way="],
    }],
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
