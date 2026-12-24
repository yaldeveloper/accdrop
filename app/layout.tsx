import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import "./fonts.css";
import "./admin.css";
import "./ui.css";
import "./shop.css";
import "./flow.css";
import { Sprites } from "@/components/brand";
import { StoreProvider } from "@/components/store";
import { AccountProvider } from "@/components/account";
import { SiteChrome } from "@/components/chrome";
import { CatalogBoot } from "@/components/catalog-boot";
import { TelegramMiniApp } from "@/components/telegram";
import { loadCatalog } from "@/lib/server/catalog";
import { publicCatalog } from "@/lib/catalog-sync";
import { pageMeta, RSS, SITE } from "@/lib/site";

/** Product edits from the admin panel reach static pages within a minute (and instantly via revalidatePath). */
export const revalidate = 60;

const verification = (k: string) => process.env[k] || undefined;

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  ...pageMeta({
    title: "اک‌دراپ | خرید اشتراک ChatGPT، Gemini و ابزارهای حرفه‌ای با تومان", path: "/",
    description: "خرید ChatGPT Plus، Gemini، اسپاتیفای، نتفلیکس، CapCut، LinkedIn Premium و سرویس‌های دیجیتال دیگر با تومان؛ بدون کارت ارزی؛ تحویل در صفحه سفارش، گارانتی مشخص برای هر محصول و پشتیبانی فارسی.",
  }),
  title: { default: "اک‌دراپ | خرید اشتراک ChatGPT، Gemini و ابزارهای حرفه‌ای با تومان", template: "%s | اک‌دراپ" },
  // Each page sets its own canonical; a page that forgets one must not claim to be the home page.
  alternates: { types: RSS },
  applicationName: SITE.faName,
  creator: SITE.name, publisher: SITE.name,
  category: "shopping",
  formatDetection: { telephone: false, email: false, address: false },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  // Search Console, Bing Webmaster Tools and Yandex Webmaster ownership checks, set in the server's environment.
  verification: {
    google: verification("GOOGLE_SITE_VERIFICATION"), yandex: verification("YANDEX_VERIFICATION"),
    other: { ...(verification("BING_SITE_VERIFICATION") ? { "msvalidate.01": verification("BING_SITE_VERIFICATION")! } : {}) },
  },
  appleWebApp: { title: SITE.faName, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#B9F54A", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  for (const s of ["arabic", "latin"]) preload(`/fonts/estedad-${s}-5.3.1.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  await loadCatalog();
  const catalog = publicCatalog();
  return (
    <html lang="fa" dir="rtl">
      <body>
        <Sprites />
        <CatalogBoot catalog={catalog}><AccountProvider><TelegramMiniApp /><StoreProvider><SiteChrome>{children}</SiteChrome></StoreProvider></AccountProvider></CatalogBoot>
      </body>
    </html>
  );
}
