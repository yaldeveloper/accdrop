// Provider-independent e-commerce events, named like GA4's. Nothing is sent anywhere by itself: each event goes to
// `window.dataLayer` (Tag Manager's own format), to listeners of the «accdrop:track» window event, and to sinks added with
// addSink(). To connect a provider, add one sink here. See docs/redesign/ANALYTICS.md.
import { shelfOf } from "./shelves";
import { productById, type Selection } from "./catalog";

export type EventName =
  | "view_item_list" | "select_item" | "view_item" | "search" | "select_plan" | "add_to_cart" | "remove_from_cart" | "begin_checkout"
  | "login_completed" | "add_payment_info" | "payment_submitted" | "purchase" | "order_delivered" | "renewal_started"
  | "renewal_completed" | "support_opened";
type Value = string | number | boolean | undefined;
export type Item = { item_id: string; item_name: string; item_category: string; item_variant?: string; price?: number; quantity?: number };
export type Params = Record<string, Value | Item[]>;
type Sink = (name: EventName, params: Params) => void;

const sinks: Sink[] = [];
export const addSink = (s: Sink) => { sinks.push(s); };

/** A cart line or option as an analytics item. Only catalog facts: never the email, username or password of a line. */
export function itemOf(l: Pick<Selection, "id"> & Partial<Selection> & { price?: number }): Item {
  const p = productById(l.id);
  return { item_id: p.id, item_name: p.name, item_category: shelfOf(p), item_variant: l.plan ? `${l.plan}|${l.type}` : undefined, price: l.price, quantity: l.seats ?? 1 };
}

/** Anything that looks like personal data is dropped, so a mistake in a caller can't leak it. */
const UNSAFE = /@|(\+?98|0)9\d{9}|\d{16}/;
const clean = (params: Params): Params => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && !(typeof v === "string" && UNSAFE.test(v))));

export function track(name: EventName, params: Params = {}) {
  if (typeof window === "undefined") return;
  const data = { ...clean(params), device: innerWidth < 768 ? "mobile" : "desktop" };
  try {
    const w = window as unknown as { dataLayer?: unknown[] };
    (w.dataLayer ??= []).push({ event: name, ...data });
    dispatchEvent(new CustomEvent("accdrop:track", { detail: { name, params: data } }));
    for (const s of sinks) s(name, data);
  } catch { /* measuring must never break the shop */ }
}

/** Sends an event once per key on this device (one purchase per order, however often its page is opened). */
export function trackOnce(key: string, name: EventName, params: Params = {}) {
  try {
    const k = `accdrop-ev:${name}:${key}`;
    if (localStorage.getItem(k)) return;
    localStorage.setItem(k, "1");
  } catch { return; }
  track(name, params);
}
