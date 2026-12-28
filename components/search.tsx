"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { familySoldOut } from "@/lib/catalog";
import { productHref } from "@/lib/content";
import { namesVersion, searchProducts } from "@/lib/search";
import { shelves, SHELF_ICON } from "@/lib/shelves";
import { cardPrice } from "@/lib/versions";
import { track } from "@/lib/analytics";
import { fa } from "@/lib/format";
import { Icon } from "./brand";
import { Dialog, Price, ProductLogo } from "./ui";
import { useStore } from "./store";
import { cardHref, nameOf, useOf } from "@/lib/cards";
import { shelfHref } from "@/lib/shelf-pages";

const MAX = 7;

/** The site's one search: opened from the header, the bottom bar or «/». Persian and English names both work. */
export function SearchDialog() {
  const { searchOpen, close } = useStore();
  const router = useRouter();
  const path = usePathname();
  const [query, setQuery] = useState("");
  const [act, setAct] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const q = useDeferredValue(query.trim());
  const all = useMemo(() => (q ? searchProducts(q) : []), [q]);
  const found = all.slice(0, MAX);

  useEffect(() => { if (searchOpen) { setQuery(""); setAct(-1); } }, [searchOpen]);
  useEffect(() => { close(); }, [path, close]);
  useEffect(() => {
    if (!q) return;
    const t = setTimeout(() => track("search", { search_term: q, results: all.length }), 800);
    return () => clearTimeout(t);
  }, [q, all.length]);

  const allHref = `/services?q=${encodeURIComponent(query.trim())}`;
  const submit = () => {
    if (found[act]) router.push(productHref(found[act]));
    else if (query.trim()) router.push(allHref);
    else return;
    close();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setAct((a) => Math.min(a + 1, found.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setAct((a) => Math.max(a - 1, -1)); }
  };

  return (
    <Dialog open={searchOpen} onClose={close} label="جستجوی سرویس" kind="search" focusRef={input}>
      <form className="sr-in" role="search" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Icon id="search" />
        <input ref={input} type="text" inputMode="search" enterKeyHint="search" placeholder="نام سرویس، فارسی یا انگلیسی" autoComplete="off" value={query}
          onChange={(e) => { setQuery(e.target.value); setAct(-1); }} onKeyDown={onKey} aria-label="جستجوی سرویس"
          role="combobox" aria-expanded={found.length > 0} aria-controls="sr-list" aria-activedescendant={found[act] ? `sr-${found[act].id}` : undefined} />
        <button type="button" className="btn btn-text btn-sm" onClick={close}>بستن</button>
      </form>
      <div className="dlg-b sr-b">
        <p className="sr" role="status">{q ? (all.length ? `${fa(all.length)} نتیجه` : "نتیجه‌ای پیدا نشد") : ""}</p>
        {!q ? (
          <>
            <h2 className="sr-h">دسته‌بندی‌ها</h2>
            <ul className="sr-cats">{shelves().map((s) => (
              <li key={s.key}><Link href={shelfHref(s.key)} onClick={close}><Icon id={SHELF_ICON[s.key]} />{s.title}</Link></li>
            ))}</ul>
          </>
        ) : found.length ? (
          <>
            <ul id="sr-list" role="listbox" aria-label="نتایج" className="sr-list">
              {found.map((p, i) => {
                const out = familySoldOut(p), c = cardPrice(p);
                return (
                  <li key={p.id} id={`sr-${p.id}`} role="option" aria-selected={i === act}>
                    <Link href={p.family || namesVersion(p, q) ? productHref(p) : cardHref(p)} tabIndex={-1} className={i === act ? "on" : ""} onClick={() => { track("select_item", { item_list_name: "search", item_id: p.id }); close(); }}>
                      <ProductLogo id={p.id} size={44} />
                      <span className="tx"><b><bdi>{nameOf(p)}</bdi></b><small>{useOf(p)}</small></span>
                      {out ? <span className="bdg">ناموجود</span> : <Price value={c.price} from={c.from} />}
                    </Link>
                  </li>
                );
              })}
            </ul>
            {all.length > MAX && <Link className="btn btn-line btn-block" href={allHref} onClick={close}>مشاهده هر {fa(all.length)} نتیجه</Link>}
          </>
        ) : (
          <div className="sr-none">
            <b>برای «{q}» نتیجه‌ای پیدا نشد.</b>
            <p className="muted">املای دیگری را امتحان کنید یا نام انگلیسی سرویس را بنویسید.</p>
            <Link className="btn btn-line" href={`/account/tickets/new?topic=request&q=${encodeURIComponent(q)}`} onClick={close}>درخواست افزودن این سرویس</Link>
          </div>
        )}
      </div>
    </Dialog>
  );
}
