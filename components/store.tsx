"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ALL_PRODUCTS, pricedLines, sellable, type Selection } from "@/lib/catalog";
import { itemOf, track } from "@/lib/analytics";

export type CartLine = Selection & { price: number };

type Store = {
  cart: CartLine[];
  total: number;
  /** False until the saved cart has been read, so pages don't flash «empty» first. */
  cartReady: boolean;
  cartOpen: boolean;
  searchOpen: boolean;
  toast: string | null;
  /** Returns false when the same line is already in the cart. */
  addLine: (sel: Selection) => boolean;
  /** Adds the lines that are on sale and not in the cart yet, and says how many that was. */
  addLines: (sels: Selection[]) => number;
  removeLine: (i: number) => void;
  /** Removes several lines at once (the ones just ordered). */
  removeLines: (is: number[]) => void;
  /** Changes one cart line (its plan, or an add-on at checkout). */
  updateLine: (i: number, patch: Partial<Selection>) => void;
  openCart: () => void;
  openSearch: () => void;
  close: () => void;
  notify: (msg: string) => void;
};

const Ctx = createContext<Store | null>(null);

/** Identifies a cart line across pages (the static IP add-on can change at checkout, so it is left out). */
export const lineKey = (l: Selection) => [l.id, l.plan, l.type, l.seats ?? 1].join("~");
const KEY = "accdrop-cart";
const sameLine = (a: Selection, b: Selection) => lineKey(a) === lineKey(b) && (a.ip ?? "") === (b.ip ?? "");
const onSale = (l: Selection) => ALL_PRODUCTS.some((p) => p.id === l.id && !p.hidden && sellable(p, l));

export function StoreProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<Selection[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "[]") as Selection[];
      const open = saved.filter(onSale);
      setLines(open);
      if (open.length < saved.length) {
        localStorage.setItem(KEY, JSON.stringify(open));
        notify("بخشی از سبد خرید شما ناموجود شده و از سبد حذف شد.");
      }
    } catch { /* storage unavailable */ }
    setCartReady(true);
  }, [notify]);

  const persist = useCallback((next: Selection[]) => {
    setLines(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
  }, []);

  const close = useCallback(() => { setCartOpen(false); setSearchOpen(false); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement | null)?.tagName ?? "");
      if (e.key === "/" && !typing && !document.querySelector("dialog[open]")) { e.preventDefault(); setSearchOpen(true); }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  // Prices always come from the catalog in memory, never from what was saved with the cart.
  const cart = pricedLines(lines);
  const total = cart.reduce((s, l) => s + l.price, 0);
  const version = `${total}|${JSON.stringify(lines)}`;

  const value = useMemo<Store>(() => ({
    cart, total, cartReady, cartOpen, searchOpen, toast,
    addLines: (sels) => {
      const fresh = sels.filter((s, i) => onSale(s) && !lines.some((l) => sameLine(l, s)) && sels.findIndex((x) => sameLine(x, s)) === i);
      if (!fresh.length) return 0;
      persist([...lines, ...fresh]);
      const added = pricedLines(fresh);
      track("add_to_cart", { currency: "IRT", value: added.reduce((s, l) => s + l.price, 0), items: added.map((l) => itemOf(l)) });
      return fresh.length;
    },
    addLine: (sel) => {
      if (lines.some((l) => sameLine(l, sel)) || !onSale(sel)) return false;
      persist([...lines, sel]);
      const [l] = pricedLines([sel]);
      track("add_to_cart", { currency: "IRT", value: l.price, items: [itemOf(l)] });
      return true;
    },
    removeLine: (i) => {
      if (cart[i]) track("remove_from_cart", { currency: "IRT", value: cart[i].price, items: [itemOf(cart[i])] });
      persist(lines.filter((_, j) => j !== i));
    },
    removeLines: (is) => persist(lines.filter((_, j) => !is.includes(j))),
    updateLine: (i, patch) => persist(lines.map((l, j) => (j === i ? { ...l, ...patch } : l))),
    openCart: () => { setSearchOpen(false); setCartOpen(true); },
    openSearch: () => { setCartOpen(false); setSearchOpen(true); },
    close, notify,
  }), [version, cartReady, cartOpen, searchOpen, toast, persist, close, notify]); // eslint-disable-line react-hooks/exhaustive-deps

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside <StoreProvider>");
  return s;
}
