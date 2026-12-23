// Provider-independent e-commerce events, named like GA4's. Each event goes to `window.dataLayer` (Tag Manager's own
// format), to listeners of the «accdrop:track» window event, to sinks added with addSink(), and, for the few steps the
// admin's statistics page shows, to the shop's own server (/api/ev, see lib/server/stats.ts). Nothing goes to an outside
// service. See docs/redesign/ANALYTICS.md.
import { shelfOf } from "./shelves";
import { productById, type Selection } from "./catalog";

export type EventName =
  | "page_view" | "view_item_list" | "select_item" | "view_item" | "search" | "select_plan" | "add_to_cart" | "remove_from_cart" | "begin_checkout"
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
    beacon(name, data);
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

// ----- The shop's own statistics -----
// Only these events reach the server, batched: one request a few seconds after the first one, or when the tab is hidden.
const SENT = new Set<EventName>(["page_view", "view_item", "add_to_cart", "begin_checkout", "add_payment_info", "payment_submitted", "search", "support_opened"]);
const SESSION_GAP = 30 * 60_000;
type Queued = { n: EventName; p: string; i?: string; val?: number; src?: string };
let queue: Queued[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let hooked = false;

const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => (b % 36).toString(36)).join("") + Date.now().toString(36).slice(-4);

/** A random id for this browser and one for this visit (a new visit after 30 minutes without activity). Nothing personal. */
function ids(): { v: string; s: string; fresh: boolean } | null {
  try {
    let v = localStorage.getItem("accdrop-vid");
    if (!v) { v = rid(); localStorage.setItem("accdrop-vid", v); }
    const now = Date.now();
    const [s0, last] = (localStorage.getItem("accdrop-sid") ?? "").split(":");
    const fresh = !s0 || !(now - Number(last) < SESSION_GAP);
    const s = fresh ? rid() : s0;
    localStorage.setItem("accdrop-sid", `${s}:${now}`);
    return { v, s, fresh };
  } catch { return null; }
}

/** Where this visit came from: ?utm_source=…, or the site that linked here. Only on the first page of a visit. */
function source() {
  const u = new URLSearchParams(location.search).get("utm_source");
  if (u) return u.slice(0, 40);
  try { const r = document.referrer && new URL(document.referrer); return r && r.host !== location.host ? r.host : undefined; } catch { return undefined; }
}

/** Order codes and anything after «?» stay out of the path. */
const pathOf = (p: string) => p.replace(/^\/orders\/[^/]+/, "/orders/:code");

function flush() {
  clearTimeout(timer);
  timer = undefined;
  if (!queue.length) return;
  const id = ids();
  if (!id) { queue = []; return; }
  const body = JSON.stringify({ v: id.v, s: id.s, d: innerWidth < 768 ? "mobile" : "desktop", e: queue.splice(0, 30) });
  try {
    if (!navigator.sendBeacon?.("/api/ev", new Blob([body], { type: "text/plain" }))) fetch("/api/ev", { method: "POST", body, keepalive: true }).catch(() => {});
  } catch { /* never break the shop */ }
}

function beacon(name: EventName, data: Params) {
  if (!SENT.has(name) || location.pathname.startsWith("/admin") || navigator.webdriver && !localStorage.getItem("accdrop-ev-test")) return;
  const first = (data.items as Item[] | undefined)?.[0];
  const e: Queued = { n: name, p: pathOf(location.pathname) };
  if (name === "search") { e.i = String(data.search_term ?? ""); e.val = Number(data.results ?? 0); }
  else if (first?.item_id) e.i = first.item_id;
  else if (typeof data.item_id === "string") e.i = data.item_id;
  if (name !== "search" && typeof data.value === "number") e.val = data.value;
  if (name === "page_view") {
    const id = ids();
    if (!id) return;
    if (id.fresh) e.src = source();
  }
  queue.push(e);
  if (!hooked) {
    hooked = true;
    addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
    addEventListener("pagehide", flush);
  }
  if (queue.length >= 30) flush();
  else timer ??= setTimeout(flush, 4000);
}
