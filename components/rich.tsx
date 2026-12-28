import Link from "next/link";
import { Fragment } from "react";
import { listed } from "@/lib/catalog";
import { productHref } from "@/lib/content";

/** A paragraph of copy with [text](#product-id) and [text](/path) links. A product not on sale reads as plain text. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/);
  return (
    <p>{parts.map((x, i) => {
      const m = x.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (!m) return <Fragment key={i}>{x}</Fragment>;
      const [, label, to] = m;
      if (to.startsWith("#")) {
        const p = listed().find((p) => p.id === to.slice(1));
        return p ? <Link key={i} className="link" href={productHref(p)}>{label}</Link> : <Fragment key={i}>{label}</Fragment>;
      }
      return <Link key={i} className="link" href={to}>{label}</Link>;
    })}</p>
  );
}
