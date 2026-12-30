// One place for what search engines and link previews read about the site: its address, names, social profiles,
// each page's <head> (title, description, canonical, Open Graph, X card) and the shared structured data (schema.org).
import type { Metadata } from "next";

export const SITE = {
  url: "https://accdrop.ir",
  name: "AccDrop",
  faName: "اک‌دراپ",
  email: "hello@accdrop.ir",
  /** The shop bot (lib/server/bot): browse, order, pay and get the delivery inside Telegram. */
  bot: "https://t.me/Accdropshop_bot",
  /** Support on Telegram, answered by a person during support hours. */
  support: "https://t.me/accdrop_support",
  locale: "fa_IR",
  lang: "fa-IR",
  /** Support hours, as on /contact. */
  hours: { opens: "09:00", closes: "23:59" },
} as const;

export const abs = (path: string) => (path.startsWith("http") ? path : `${SITE.url}${path.startsWith("/") ? "" : "/"}${path}`);

/** Profiles that belong to the shop: they tie the brand's accounts to the site in search results. */
export const SOCIAL = [process.env.NEXT_PUBLIC_TELEGRAM_URL, process.env.NEXT_PUBLIC_INSTAGRAM_URL].filter((u): u is string => !!u && /^https:\/\//.test(u));

export const RSS = { "application/rss+xml": [{ url: "/blog/rss.xml", title: "بلاگ اک‌دراپ" }] };

/** The page's link-preview image, drawn by app/og/[...path]/route.tsx. */
export const ogPath = (path: string) => `/og${path === "/" ? "/home" : path}.png`;

/**
 * The <head> of a public page. Open Graph and X fields are set on every page: a page that leaves them out
 * inherits the home page's, and its shared link would show the wrong title.
 */
export function pageMeta(o: { title: string; description: string; path: string; absolute?: boolean; image?: string; type?: "website" | "article"; published?: string; modified?: string; noindex?: boolean }): Metadata {
  const image = { url: o.image ?? ogPath(o.path), width: 1200, height: 630, alt: o.title, type: "image/png" };
  return {
    title: o.absolute ? { absolute: o.title } : o.title,
    description: o.description,
    alternates: { canonical: o.path, types: RSS },
    openGraph: {
      title: o.title, description: o.description, url: o.path, siteName: SITE.faName, locale: SITE.locale, type: o.type ?? "website", images: [image],
      ...(o.type === "article" ? { publishedTime: o.published, modifiedTime: o.modified, authors: [SITE.url] } : {}),
    },
    twitter: { card: "summary_large_image", title: o.title, description: o.description, images: [image.url] },
    ...(o.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

export const ORG_ID = `${SITE.url}/#org`;
export const WEBSITE_ID = `${SITE.url}/#website`;
export const LOGO = `${SITE.url}/brand/logo-512.png`;

/** The shop as an organization (Google's knowledge panel, logo in results) and as a website. */
export const organizationLd = () => ({
  "@type": "OnlineStore", "@id": ORG_ID, name: SITE.name, alternateName: [SITE.faName, "اک دراپ", "AccDrop.ir"], url: `${SITE.url}/`,
  logo: { "@type": "ImageObject", url: LOGO, width: 512, height: 512 }, image: LOGO, email: SITE.email,
  description: "فروشگاه آنلاین اشتراک و اکانت سرویس‌های خارجی، مثل ChatGPT، Gemini، اسپاتیفای و گیفت کارت، با پرداخت تومانی.",
  areaServed: { "@type": "Country", name: "Iran" }, currenciesAccepted: "IRR", paymentAccepted: "کارت به کارت، رمزارز",
  knowsLanguage: "fa",
  contactPoint: [{
    "@type": "ContactPoint", contactType: "customer support", email: SITE.email, availableLanguage: ["Persian", "fa"], url: `${SITE.url}/contact`,
    hoursAvailable: { "@type": "OpeningHoursSpecification", dayOfWeek: ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: SITE.hours.opens, closes: SITE.hours.closes },
  }],
  ...(SOCIAL.length ? { sameAs: SOCIAL } : {}),
});
export const websiteLd = () => ({
  "@type": "WebSite", "@id": WEBSITE_ID, url: `${SITE.url}/`, name: SITE.faName, alternateName: SITE.name, inLanguage: SITE.lang, publisher: { "@id": ORG_ID },
  potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${SITE.url}/services?q={search_term_string}` }, "query-input": "required name=search_term_string" },
});

/** Home › … › here, with the last item the page itself. */
export const breadcrumbLd = (items: [name: string, path: string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: [["خانه", "/"] as [string, string], ...items].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(path) })),
});

/** A JSON-LD graph as script text that cannot close the <script> tag early. */
export const ldJson = (...nodes: object[]) => JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");

export function JsonLd({ nodes }: { nodes: object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(...nodes) }} />;
}
