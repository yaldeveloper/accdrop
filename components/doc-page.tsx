"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Crumbs } from "./ui";

const PAGES = [["/about", "درباره ما"], ["/faq", "سؤالات متداول"], ["/guarantee", "گارانتی و بازگشت وجه"], ["/terms", "قوانین و مقررات"], ["/privacy", "حریم خصوصی"], ["/contact", "تماس با ما"]] as const;

/** Text pages (about, policies, contact): the same frame and a menu of the others. */
export function DocPage({ title, lead, updated, children }: { title: string; lead?: string; updated?: string; children: ReactNode }) {
  const path = usePathname();
  return (
    <main className="wrap doc2">
      <Crumbs items={[[title]]} />
      <nav className="doc-nav" aria-label="صفحه‌های راهنما">{PAGES.map(([href, t]) => <Link key={href} href={href} className={path === href ? "on" : ""} aria-current={path === href ? "page" : undefined}>{t}</Link>)}</nav>
      <article className="doc-b">
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
        {updated && <small className="muted">آخرین به‌روزرسانی: {updated}</small>}
        {children}
      </article>
    </main>
  );
}
