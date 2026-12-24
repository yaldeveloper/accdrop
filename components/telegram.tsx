"use client";

// The store as the shop bot's Mini App (lib/server/bot/webapp.ts). Telegram opens the site with signed launch data in the
// address's #hash; this file talks to Telegram the way its own telegram-web-app.js does (that script is not loaded: it
// lives on telegram.org, which the CSP and some networks in Iran block). Outside Telegram nothing here does anything.
// https://core.telegram.org/api/web-events

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, useAccount } from "./account";

type Launch = { initData: string; platform: string; version: string };
const KEY = "ad_tg";

let cached: Launch | null | undefined;
/** The launch data, when this page runs inside Telegram. Read once from the #hash, then kept for the tab's life. */
export function tgLaunch(): Launch | null {
  if (cached !== undefined) return cached;
  if (typeof window === "undefined") return null;
  try {
    const h = new URLSearchParams(location.hash.slice(1));
    const initData = h.get("tgWebAppData");
    if (initData) {
      cached = { initData, platform: h.get("tgWebAppPlatform") ?? "", version: h.get("tgWebAppVersion") ?? "" };
      sessionStorage.setItem(KEY, JSON.stringify(cached));
      history.replaceState(history.state, "", location.pathname + location.search);
      return cached;
    }
    cached = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Launch | null;
  } catch { cached = null; }
  return cached ?? null;
}

type Win = Window & {
  TelegramWebviewProxy?: { postEvent(type: string, data: string): void };
  Telegram?: { WebView?: { receiveEvent(type: string, data: unknown): void } };
  TelegramGameProxy?: { receiveEvent(type: string, data: unknown): void };
  external: { notify?(s: string): void };
};

export function postEvent(type: string, data: Record<string, unknown> = {}) {
  const w = window as unknown as Win;
  try {
    if (w.TelegramWebviewProxy) return w.TelegramWebviewProxy.postEvent(type, JSON.stringify(data));
    if (w.external && "notify" in w.external) return w.external.notify!(JSON.stringify({ eventType: type, eventData: data }));
    window.parent.postMessage(JSON.stringify({ eventType: type, eventData: data }), "https://web.telegram.org");
  } catch { /* an older Telegram without this event: it is simply skipped */ }
}

type Handler = (data: Record<string, unknown>) => void;
const handlers = new Map<string, Set<Handler>>();
let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  const fire = (type: string, data: unknown) => handlers.get(type)?.forEach((f) => f((data ?? {}) as Record<string, unknown>));
  const w = window as unknown as Win;
  w.Telegram = { ...w.Telegram, WebView: { ...w.Telegram?.WebView, receiveEvent: fire } };
  w.TelegramGameProxy = { receiveEvent: fire };
  window.addEventListener("message", (e) => {
    if (e.origin !== "https://web.telegram.org") return;
    try { const m = JSON.parse(String(e.data)) as { eventType?: string; eventData?: unknown }; if (m.eventType) fire(m.eventType, m.eventData); } catch { /* not Telegram's */ }
  });
}
export function onEvent(type: string, f: Handler) {
  listen();
  if (!handlers.has(type)) handlers.set(type, new Set());
  handlers.get(type)!.add(f);
  return () => { handlers.get(type)?.delete(f); };
}

/** "not_linked" until the customer's Telegram account has shared its phone number with the bot. */
export async function tgSignIn(): Promise<{ ok: boolean; error?: string }> {
  const l = tgLaunch();
  if (!l) return { ok: false, error: "not_telegram" };
  const r = await api<{ ok: boolean }>("/api/auth/telegram", { body: { initData: l.initData } });
  return { ok: !!r.ok, error: r.error };
}

/** Inside Telegram: tells it the page is ready, fills the screen, matches the colours, runs the back button, and signs in
 *  a customer already known to the bot. */
export function TelegramMiniApp() {
  const { ready, user, reload } = useAccount();
  const router = useRouter();
  const path = usePathname();
  const [on, setOn] = useState(false);
  const tried = useRef(false);

  useEffect(() => {
    if (!tgLaunch()) return;
    setOn(true);
    document.documentElement.classList.add("tg");
    postEvent("web_app_ready");
    postEvent("web_app_expand");
    postEvent("web_app_set_header_color", { color: "#B9F54A" });
    postEvent("web_app_set_background_color", { color: "#FFFFFF" });
    postEvent("web_app_set_bottom_bar_color", { color: "#0B0C0E" }); // the dark bottom menu (.bnav)
    // Swiping down scrolls the page instead of closing the store.
    postEvent("web_app_setup_swipe_behavior", { allow_vertical_swipe: false });
    return onEvent("back_button_pressed", () => router.back());
  }, [router]);

  useEffect(() => {
    if (on) postEvent("web_app_setup_back_button", { is_visible: path !== "/" });
  }, [on, path]);

  useEffect(() => {
    if (!on || !ready || user || tried.current) return;
    tried.current = true;
    void tgSignIn().then((r) => { if (r.ok) void reload(); });
  }, [on, ready, user, reload]);

  return null;
}

/** On the sign-in page inside Telegram: signs in with the phone number of the Telegram account, shared with the bot by
 *  Telegram's own dialog (the bot links it, lib/server/bot/index.ts linkContact). */
export function TelegramLogin({ onDone }: { onDone: () => void }) {
  const { reload } = useAccount();
  const [on, setOn] = useState(false);
  const [state, setState] = useState<"idle" | "wait" | "fail" | "admin">("idle");
  useEffect(() => { setOn(!!tgLaunch()); }, []);
  useEffect(() => onEvent("phone_requested", (d) => {
    if (d.status !== "sent") { setState("idle"); return; }
    // The number reaches the bot a moment after the dialog closes.
    let n = 0;
    const tick = async () => {
      const r = await tgSignIn();
      if (r.ok) { await reload(); onDone(); return; }
      if (r.error === "admin") { setState("admin"); return; }
      if (++n < 10) setTimeout(tick, 1500); else setState("fail");
    };
    void tick();
  }), [reload, onDone]);
  if (!on) return null;
  const ask = async () => {
    setState("wait");
    const r = await tgSignIn();
    if (r.ok) { await reload(); onDone(); return; }
    if (r.error === "admin") { setState("admin"); return; }
    postEvent("web_app_request_phone");
  };
  return (
    <div className="tg-login">
      <button type="button" className="btn btn-dark btn-block" onClick={ask} disabled={state === "wait"}>
        {state === "wait" ? "در انتظار تأیید شماره…" : "ورود با شماره تلگرام"}
      </button>
      <p className="muted">
        {state === "fail" ? "شماره هنوز نرسیده. یک بار دیگر بزنید، یا با رمز وارد شوید."
          : state === "admin" ? "حساب مدیر فقط با رمز وارد می‌شود."
          : "تلگرام شماره شما را تأیید می‌کند و همان حساب سایت و ربات باز می‌شود؛ رمز لازم نیست."}
      </p>
    </div>
  );
}
