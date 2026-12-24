"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { familySoldOut, listed } from "@/lib/catalog";
import { browse, NO_FILTERS, SORTS, type Filters, type SortKey } from "@/lib/search";
import { asShelf, shelves, SHELVES, type Shelf } from "@/lib/shelves";
import { cardPrice } from "@/lib/versions";
import { WAYS, waysOf, type Way } from "@/lib/terms";
import { track } from "@/lib/analytics";
import { fa, money } from "@/lib/format";
import { Icon } from "./brand";
import { ProductGrid } from "./product-card";
import { Dialog, DialogHead, EmptyState } from "./ui";
import { TrackList } from "./track";

/** The address holds the whole state (?c=ai&q=…&stock=1&min=&max=&way=own&sort=cheap), so a list can be shared and Back returns to it. */
function read(sp: Pick<URLSearchParams, "get">, canRank: boolean, base: Shelf | null = null): Filters {
  const n = (k: string) => Math.max(0, Math.trunc(Number(sp.get(k)) || 0));
  const way = sp.get("way"), sort = sp.get("sort");
  return {
    q: sp.get("q") ?? "", shelf: asShelf(sp.get("c")) ?? base, stock: sp.get("stock") === "1", min: n("min"), max: n("max"),
    way: way && way in WAYS ? (way as Way) : null,
    sort: sort && sort in SORTS && (sort !== "popular" || canRank) ? (sort as SortKey) : "featured",
  };
}
function write(f: Filters) {
  const sp = new URLSearchParams();
  if (f.shelf) sp.set("c", f.shelf);
  if (f.q.trim()) sp.set("q", f.q.trim());
  if (f.stock) sp.set("stock", "1");
  if (f.min) sp.set("min", String(f.min));
  if (f.max) sp.set("max", String(f.max));
  if (f.way) sp.set("way", f.way);
  if (f.sort !== "featured") sp.set("sort", f.sort);
  return sp.toString();
}

/** Round price steps that split today's catalog into useful parts. */
function priceSteps() {
  const prices = listed().filter((p) => !familySoldOut(p)).map((p) => cardPrice(p).price).sort((a, b) => a - b);
  if (prices.length < 4) return [];
  const nice = (x: number) => { const m = 10 ** Math.floor(Math.log10(x)); return Math.ceil(x / (m / 2)) * (m / 2); };
  return [...new Set([0.25, 0.5, 0.75].map((q) => nice(prices[Math.floor(prices.length * q)])))];
}

type Params = Pick<URLSearchParams, "get" | "toString">;
/** `shelf` is the category a landing page (/services/ai) opens on. */
export function ServiceBrowser({ popular, shelf = null }: { popular: string[]; shelf?: Shelf | null }) {
  return <Browser params={useSearchParams()} popular={popular} base={shelf} />;
}
/** The unfiltered page as static HTML: crawlers read it, and the list is on screen before the address is known. */
export function ServiceBrowserShell({ popular, shelf = null }: { popular: string[]; shelf?: Shelf | null }) {
  return <Browser params={NO_PARAMS} popular={popular} base={shelf} />;
}
const NO_PARAMS = new URLSearchParams();

function Browser({ params, popular, base }: { params: Params; popular: string[]; base: Shelf | null }) {
  const canRank = popular.length >= 4;
  const [f, setF] = useState<Filters>(() => read(params, canRank, base));
  const [sheet, setSheet] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // On a landing page the category is in the path, not the query.
  const mine = useRef(base ? params.toString() : write(f));

  // A link to another category or the Back button changed the address: follow it.
  useEffect(() => {
    const now = params.toString();
    if (now === mine.current) return;
    mine.current = now;
    setF(read(new URLSearchParams(now), canRank, base));
  }, [params, canRank, base]);

  /** Typing replaces the address; choosing a category is a step Back can undo. */
  const set = (patch: Partial<Filters>, step = false) => {
    const next = { ...f, ...patch };
    setF(next);
    const qs = write(next), url = qs ? `/services?${qs}` : "/services";
    mine.current = qs;
    if (url === location.pathname + location.search) return;
    history[step ? "pushState" : "replaceState"](null, "", url);
  };

  const q = useDeferredValue(f.q);
  const list = useMemo(() => browse({ ...f, q }, popular), [f, q, popular]);
  const steps = useMemo(priceSteps, []);
  const cats = shelves();
  const extra = [f.stock, f.min || f.max, f.way].filter(Boolean).length;
  const filtered = !!f.q.trim() || !!f.shelf || extra > 0;
  const open = list.filter((p) => !familySoldOut(p)).length;

  useEffect(() => {
    const term = f.q.trim();
    if (!term) return;
    const t = setTimeout(() => track("search", { search_term: term, results: list.length }), 1000);
    return () => clearTimeout(t);
  }, [f.q, list.length]);

  const controls = (id: string) => (
    <div className="flt">
      <label className="ckb"><input type="checkbox" checked={f.stock} onChange={(e) => set({ stock: e.target.checked })} />فقط سرویس‌های موجود</label>
      <fieldset>
        <legend className="lbl">محدوده قیمت</legend>
        <div className="flt-o">
          {[[0, 0], ...steps.map((s, i) => [i ? steps[i - 1] : 0, s]), ...(steps.length ? [[steps[steps.length - 1], 0]] : [])].map(([a, b]) => (
            <label key={`${a}-${b}`} className="rad"><input type="radio" name={`${id}-price`} checked={f.min === a && f.max === b} onChange={() => set({ min: a, max: b })} />
              {!a && !b ? "همه قیمت‌ها" : !a ? `تا ${money(b)} تومان` : !b ? `بیشتر از ${money(a)} تومان` : `${money(a)} تا ${money(b)} تومان`}</label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="lbl">نحوه دریافت</legend>
        <div className="flt-o">
          <label className="rad"><input type="radio" name={`${id}-way`} checked={!f.way} onChange={() => set({ way: null })} />همه روش‌ها</label>
          {(Object.keys(WAYS) as Way[]).filter((w) => listed().some((p) => waysOf(p).includes(w))).map((w) => (
            <label key={w} className="rad"><input type="radio" name={`${id}-way`} checked={f.way === w} onChange={() => set({ way: w })} />{WAYS[w].title}</label>
          ))}
        </div>
      </fieldset>
    </div>
  );
  const reset = () => set({ ...NO_FILTERS, sort: f.sort }, true);

  return (
    <div className="br">
      <div className="br-q">
        <Icon id="search" />
        <input ref={input} className="inp" type="search" enterKeyHint="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="نام سرویس، فارسی یا انگلیسی" aria-label="جستجو در سرویس‌ها" />
        {f.q && <button type="button" className="icon-btn" onClick={() => { set({ q: "" }); input.current?.focus(); }} aria-label="پاک کردن جستجو"><Icon id="x" /></button>}
      </div>

      <div className="br-cats" role="group" aria-label="دسته‌بندی">
        <button type="button" aria-pressed={!f.shelf} onClick={() => set({ shelf: null }, true)}>همه</button>
        {cats.map((c) => <button key={c.key} type="button" aria-pressed={f.shelf === c.key} onClick={() => set({ shelf: f.shelf === c.key ? null : c.key }, true)}>{c.title}</button>)}
      </div>

      <div className="br-g">
        <aside className="br-side" aria-label="فیلترها"><h2>فیلترها</h2>{controls("side")}{extra > 0 && <button type="button" className="btn btn-line btn-sm btn-block" onClick={() => set({ stock: false, min: 0, max: 0, way: null })}>حذف فیلترها</button>}</aside>
        <div className="br-main">
          <div className="br-bar">
            <p role="status"><b>{fa(list.length)}</b> سرویس{f.shelf ? ` در ${SHELVES[f.shelf]}` : ""}{open < list.length ? <span className="muted">، {fa(open)} موجود</span> : null}</p>
            <button type="button" className="btn btn-line btn-sm br-fb" onClick={() => setSheet(true)}><Icon id="filter" />فیلترها{extra ? <span className="br-n">{fa(extra)}</span> : null}</button>
            <label className="br-sort"><span className="sr">مرتب‌سازی</span>
              <select className="inp" value={f.sort} onChange={(e) => set({ sort: e.target.value as SortKey })}>
                {(Object.keys(SORTS) as SortKey[]).filter((k) => k !== "popular" || canRank).map((k) => <option key={k} value={k}>{SORTS[k]}</option>)}
              </select></label>
          </div>
          {list.length ? <><ProductGrid items={list} list={f.shelf ? `services_${f.shelf}` : "services"} /><TrackList name={f.shelf ? `services_${f.shelf}` : "services"} ids={list.map((p) => p.id)} /></> : (
            <EmptyState icon="search" title="سرویسی با این مشخصات پیدا نشد" text={f.q.trim() ? "املای دیگری را امتحان کنید، فیلترها را بردارید یا درخواست بدهید این سرویس اضافه شود." : "فیلترها را تغییر دهید تا سرویس‌های بیشتری ببینید."}>
              {filtered && <button type="button" className="btn btn-dark" onClick={reset}>حذف جستجو و فیلترها</button>}
              {f.q.trim() && <Link className="btn btn-line" href={`/account/tickets/new?topic=request&q=${encodeURIComponent(f.q.trim())}`}>درخواست افزودن سرویس</Link>}
            </EmptyState>
          )}
        </div>
      </div>

      <Dialog open={sheet} onClose={() => setSheet(false)} label="فیلترها" kind="sheet">
        <DialogHead title="فیلترها" onClose={() => setSheet(false)} />
        <div className="dlg-b">{controls("sheet")}</div>
        <div className="dlg-f br-f2">
          <button type="button" className="btn btn-dark" onClick={() => setSheet(false)}>نمایش {fa(list.length)} سرویس</button>
          <button type="button" className="btn btn-line" disabled={!extra} onClick={() => set({ stock: false, min: 0, max: 0, way: null })}>حذف فیلترها</button>
        </div>
      </Dialog>
    </div>
  );
}
