import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/account", "/checkout", "/orders", "/login"] }, sitemap: "https://accdrop.ir/sitemap.xml" };
}
