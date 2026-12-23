import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/doc-page";
import { Icon } from "@/components/brand";
import { SHOP_FAQ } from "@/lib/faq";

export const metadata: Metadata = { title: "سؤالات متداول", description: "پاسخ سؤالات متداول درباره خرید، پرداخت کارت به کارت، تحویل، گارانتی و تمدید اشتراک در اک‌دراپ.", alternates: { canonical: "/faq" } };

export default function FaqPage() {
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: SHOP_FAQ.flatMap((g) => g.items).map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
  return (
    <DocPage title="سؤالات متداول">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      {SHOP_FAQ.map((g) => (
        <section key={g.title}><h2 className="faq-t">{g.title}</h2>
          <div className="qa">{g.items.map(([q, a]) => <details key={q}><summary>{q}<Icon id="down" /></summary><p>{a}</p></details>)}</div></section>
      ))}
      <p className="faq-end">پاسخ خود را پیدا نکردید؟ <Link className="link" href="/contact">با پشتیبانی تماس بگیرید</Link>.</p>
    </DocPage>
  );
}
