import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE.faName} | خرید اشتراک سرویس‌های جهانی با تومان`, short_name: SITE.faName, description: "خرید اشتراک ChatGPT، Gemini، اسپاتیفای و سرویس‌های دیجیتال با پرداخت تومانی.",
    start_url: "/", scope: "/", display: "standalone", dir: "rtl", lang: "fa-IR", background_color: "#FFFFFF", theme_color: "#B9F54A", categories: ["shopping"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/brand/logo-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/logo-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/logo-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
