import type { Metadata, Viewport } from "next";
import "@fontsource-variable/vazirmatn";
import "@fontsource-variable/inter";
import "./legacy.css";
import "./ui.css";
import "./shop.css";
import "./flow.css";
import { Sprites } from "@/components/brand";
import { StoreProvider } from "@/components/store";
import { AccountProvider } from "@/components/account";
import { SiteChrome } from "@/components/chrome";
import { CatalogBoot } from "@/components/catalog-boot";
import { catalogRate, catalogSupply, loadCatalog } from "@/lib/server/catalog";

/** Product edits from the admin panel reach static pages within a minute (and instantly via revalidatePath). */
export const revalidate = 60;

export const metadata: Metadata = {
  metadataBase: new URL("https://accdrop.ir"),
  title: { default: "اک‌دراپ | خرید اشتراک ChatGPT، Gemini و ابزارهای حرفه‌ای با تومان", template: "%s | اک‌دراپ" },
  description: "خرید ChatGPT Plus، Gemini، اسپاتیفای، نتفلیکس، CapCut، LinkedIn Premium و سرویس‌های دیجیتال دیگر با تومان؛ بدون کارت ارزی؛ تحویل در صفحه سفارش، گارانتی مشخص برای هر محصول و پشتیبانی فارسی.",
  alternates: { canonical: "/" },
  openGraph: { title: "اک‌دراپ", description: "اشتراک سرویس‌های خارجی، بدون کارت ارزی", locale: "fa_IR", siteName: "AccDrop" },
};

export const viewport: Viewport = { themeColor: "#111418", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const catalog = await loadCatalog();
  return (
    <html lang="fa" dir="rtl">
      <body>
        <Sprites />
        <CatalogBoot data={catalog} rate={catalogRate()} supply={catalogSupply()}><AccountProvider><StoreProvider><SiteChrome>{children}</SiteChrome></StoreProvider></AccountProvider></CatalogBoot>
      </body>
    </html>
  );
}
