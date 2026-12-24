"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cardHref, choicesOf, nameOf, useOf } from "@/lib/cards";
import { familySoldOut, listed, planKeys } from "@/lib/catalog";
import { money } from "@/lib/format";
import { HOME_LOOK, lookOf } from "@/lib/looks";
import { shelfOf, shelves, SHELF_ICON, type Shelf } from "@/lib/shelves";
import { untimed } from "@/lib/terms";
import { cardPrice } from "@/lib/versions";
import { itemOf, track } from "@/lib/analytics";
import { Icon, ProductMark } from "./brand";
import { Dialog, DialogHead, Price, ProductLogo } from "./ui";
import { shelfHref } from "@/lib/shelf-pages";

const SHOWN = 6;
/** Beside the black list of categories a black ground would not read as open, so there the first category takes the lime. */
const groundOf = (k: Shelf) => (k === "ai" ? HOME_LOOK : lookOf(k));
/** What a category shows in the menu: products in stock, those with a proper title first. */
const picksOf = (key: Shelf) => {
  const all = listed().filter((p) => shelfOf(p) === key && !familySoldOut(p)), raw = (p: (typeof all)[number]) => Number(untimed(p, planKeys(p)[0]));
  return all.sort((a, b) => raw(a) - raw(b)).slice(0, SHOWN);
};

/** The categories as tabs and, beside them, the open one's products on its own colour. Shared by the header's panel and the phone's sheet. */
function Browse({ id, onGo }: { id: string; onGo: () => void }) {
  const cats = shelves();
  const [key, setKey] = useState<Shelf>(cats[0]?.key);
  const [hot, setHot] = useState<string | null>(null);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  const cat = cats.find((c) => c.key === key) ?? cats[0];
  if (!cat) return null;
  const items = picksOf(cat.key), [bg, ink, mark] = groundOf(cat.key);
  const show = (k: Shelf) => { clearTimeout(wait.current); setKey(k); setHot(null); };
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const to = { ArrowDown: 1, ArrowUp: -1 }[e.key], at = cats.indexOf(cat);
    const next = to ? (at + to + cats.length) % cats.length : e.key === "Home" ? 0 : e.key === "End" ? cats.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault(); show(cats[next].key); (e.currentTarget.children[next] as HTMLElement).focus();
  };
  return (
    <div className="mm-g">
      <div className="mm-c" role="tablist" aria-orientation="vertical" aria-label="دسته‌بندی سرویس‌ها" tabIndex={-1} onKeyDown={keys}>
        {cats.map((c) => (
          <button type="button" role="tab" key={c.key} id={`${id}-t-${c.key}`} aria-selected={c === cat} aria-controls={`${id}-p`} tabIndex={c === cat ? 0 : -1} style={{ "--b": groundOf(c.key)[0], "--i": groundOf(c.key)[1] } as CSSProperties}
            onClick={() => show(c.key)}
            // A short wait, so crossing other categories on the way to the products does not switch them.
            onPointerEnter={(e) => { if (e.pointerType === "mouse") wait.current = setTimeout(() => show(c.key), 90); }} onPointerLeave={() => clearTimeout(wait.current)}>
            <Icon id={SHELF_ICON[c.key]} /><span>{c.title}</span>
          </button>
        ))}
      </div>
      <div className="mm-s" role="tabpanel" id={`${id}-p`} aria-labelledby={`${id}-t-${cat.key}`} key={cat.key} style={{ "--b": bg, "--i": ink, "--m": mark } as CSSProperties}>
        {items.length > 0 && <ProductMark key={hot ?? items[0].id} id={hot ?? items[0].id} className="mm-m" />}
        <ul className="mm-l">
          {items.map((p) => {
            const { price, from } = cardPrice(p), choices = items.length <= 3 ? choicesOf(p) : [];
            const go = (id: string, value: number) => { track("select_item", { item_list_name: "menu", items: [itemOf({ id, price: value })] }); onGo(); };
            return (
              <li key={p.id} onPointerEnter={() => setHot(p.id)} onFocus={() => setHot(p.id)}>
                <Link className="mm-p" href={cardHref(p)} onClick={() => go(p.id, price)}>
                  <ProductLogo id={p.id} size={52} />
                  <span className="mm-t"><b><bdi>{nameOf(p)}</bdi></b><small>{useOf(p)}</small><Price value={price} from={from} /></span>
                </Link>
                {/* Room to spare: the versions or durations are one tap away too. */}
                {choices.length > 1 && <ul className="mm-o">{choices.slice(0, 4).map((c) => (
                  <li key={c.href}><Link href={c.href} onClick={() => go(c.id, c.price)}><bdi>{c.label}</bdi><span className="num">{money(c.price)}</span></Link></li>
                ))}</ul>}
              </li>
            );
          })}
        </ul>
        <Link className="mm-a" href={shelfHref(cat.key)} onClick={onGo}>{items.length ? `همه ${cat.title}` : `مشاهده ${cat.title}`}<Icon id="left" /></Link>
      </div>
    </div>
  );
}

/** Desktop: a panel as wide as the window, opened by click and closed by Escape, a click elsewhere or leaving it by keyboard. */
export function MegaMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); box.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", away); document.addEventListener("focusin", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("focusin", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="hd-cat" ref={box}>
      <button type="button" aria-expanded={open} aria-controls="mm" onClick={() => setOpen(!open)}><Icon id="grid" />سرویس‌ها<Icon id="down" className="dn" /></button>
      <div id="mm" className="mm" hidden={!open}>{open && <Browse id="mm" onGo={() => setOpen(false)} />}</div>
    </div>
  );
}

/** Phones and tablets: the same menu as a full-screen sheet, opened from the bottom bar. */
export function MenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} label="سرویس‌ها" kind="menu">
      <DialogHead title="سرویس‌ها" onClose={onClose} />
      {open && <Browse id="ms" onGo={onClose} />}
    </Dialog>
  );
}
