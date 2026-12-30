"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { normalizeMobile, type Order, type ResellerApp, type User } from "@/lib/account";
import type { DeliveryType } from "@/lib/catalog";
import type { LegalInfo, PayMethod } from "@/lib/billing";
import type { PartnerInfo } from "@/lib/reseller";

export type Me = User & { isAdmin: boolean };
export type PlaceLine = { id: string; plan: string; type: DeliveryType; email?: string; username?: string; seats?: number; ip?: string };
export type ApiError = { error: string; index?: number; wait?: number; field?: string; prices?: number[]; rate?: number; partner?: number[] | null };

type Account = {
  ready: boolean;
  user: Me | null;
  orders: Order[];
  now: number;
  /** Payment methods the server has switched on. */
  pay: { card: boolean; crypto: boolean };
  /** Store credit the signed-in customer can spend (Toman), and whether the invite-friends program is on. */
  credit: number;
  invite: boolean;
  /** Re-reads the account (credit included). */
  reload: () => Promise<unknown>;
  /** Signs in with mobile + password, or creates the account when `create` is set. */
  signIn: (mobile: string, password: string, create?: { name: string }) => Promise<{ ok: boolean; error?: string; wait?: number }>;
  changePassword: (current: string, next: string) => Promise<{ ok: boolean; error?: string }>;
  updateProfile: (patch: Partial<Pick<User, "name" | "email">>) => Promise<boolean>;
  logout: () => Promise<void>;
  /** Creates the order on the server and returns where to send the customer to pay. `expect` is the total the customer saw
   *  before store credit: when prices have moved since, nothing is created and the new prices come back («price_changed»).
   *  With `useCredit`, the account's credit pays as much of the order as it covers. */
  placeOrder: (lines: PlaceLine[], discountCode: string, method: PayMethod, invoice: LegalInfo | null, expect: number, useCredit?: boolean) => Promise<{ code: string; payUrl: string } | ApiError>;
  refreshOrders: () => Promise<void>;
  reseller: ResellerApp | null;
  /** For an approved reseller: their prices and purchase report. */
  partner: PartnerInfo | null;
  applyReseller: (a: Omit<ResellerApp, "mobile" | "createdAt" | "status">) => Promise<boolean>;
};

const Ctx = createContext<Account | null>(null);

/** A friend's invite code from a link (?ref=CODE), kept for 30 days so the account made later is credited to them. */
const REF_KEY = "ad_ref";
const REF_DAYS = 30;
function keepRef() {
  try {
    const code = new URLSearchParams(location.search).get("ref")?.trim().toUpperCase();
    if (code && /^[A-Z2-9]{4,12}$/.test(code)) localStorage.setItem(REF_KEY, JSON.stringify({ code, at: Date.now() }));
  } catch { /* storage blocked: the invite is simply not remembered */ }
}
export function invitedBy(): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(REF_KEY) ?? "null") as { code?: string; at?: number } | null;
    return v?.code && Date.now() - (v.at ?? 0) < REF_DAYS * 86_400_000 ? v.code : null;
  } catch { return null; }
}

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T & Partial<ApiError>> {
  try {
    const r = await fetch(path, {
      method: init?.method ?? (init?.body ? "POST" : "GET"),
      headers: init?.body ? { "content-type": "application/json" } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
    return (await r.json().catch(() => ({ error: "server_error" }))) as T & Partial<ApiError>;
  } catch {
    return { error: "network" } as T & Partial<ApiError>;
  }
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<Me | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reseller, setReseller] = useState<ResellerApp | null>(null);
  const [partner, setPartner] = useState<PartnerInfo | null>(null);
  const [pay, setPay] = useState({ card: true, crypto: false });
  const [credit, setCredit] = useState(0);
  const [invite, setInvite] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const loadMine = useCallback(async () => {
    const [o, r] = await Promise.all([api<{ orders: Order[] }>("/api/orders"), api<{ reseller: ResellerApp | null } & Partial<PartnerInfo>>("/api/reseller")]);
    setOrders(o.orders ?? []);
    setReseller(r.reseller ?? null);
    setPartner(r.reseller?.status === "approved" && r.report ? { on: !!r.on, prices: r.prices ?? null, report: r.report } : null);
  }, []);

  const loadMe = useCallback(async () => {
    const r = await api<{ user: Me | null; pay: { card: boolean; crypto: boolean }; credit: number; invite: boolean }>("/api/auth/me");
    setUser(r.user ?? null);
    if (r.pay) setPay(r.pay);
    setCredit(r.credit ?? 0);
    setInvite(!!r.invite);
    if (r.user) await loadMine(); else { setOrders([]); setReseller(null); setPartner(null); }
    return r.user ?? null;
  }, [loadMine]);

  useEffect(() => {
    keepRef();
    loadMe().finally(() => setReady(true));
    const t = setInterval(() => setNow(Date.now()), 60_000); // days left and lateness; seconds are never shown
    return () => clearInterval(t);
  }, [loadMe]);

  const value = useMemo<Account>(() => ({
    ready, user, orders, now, pay, reseller, partner, credit, invite, reload: loadMe,
    signIn: async (mobile, password, create) => {
      const r = await api<{ ok: boolean }>(create ? "/api/auth/register" : "/api/auth/login",
        { body: { mobile: normalizeMobile(mobile), password, name: create?.name, ref: create ? invitedBy() ?? undefined : undefined } });
      if (r.ok && create) try { localStorage.removeItem(REF_KEY); } catch { /* nothing to clear */ }
      if (r.ok) await loadMe();
      return { ok: !!r.ok, error: r.error, wait: r.wait };
    },
    changePassword: async (current, next) => {
      const r = await api<{ ok: boolean }>("/api/auth/password", { body: { current, next } });
      return { ok: !!r.ok, error: r.error };
    },
    updateProfile: async (patch) => {
      const r = await api<{ user: Me }>("/api/auth/me", { method: "PATCH", body: patch });
      if (r.user) setUser(r.user);
      return !!r.user;
    },
    logout: async () => { await api("/api/auth/logout", { method: "POST", body: {} }); setUser(null); setOrders([]); setReseller(null); setPartner(null); },
    placeOrder: async (lines, discount, method, invoice, expect, useCredit) => {
      const r = await api<{ code: string; payUrl: string }>("/api/orders", { body: { lines, discount, method, invoice, expect, useCredit } });
      if (useCredit && r.code) void loadMe();
      return r.error || !r.code ? { error: r.error ?? "server_error", index: r.index, field: r.field, prices: r.prices, rate: r.rate, partner: r.partner } : { code: r.code, payUrl: r.payUrl };
    },
    refreshOrders: loadMine,
    applyReseller: async (a) => {
      const r = await api<{ reseller: ResellerApp }>("/api/reseller", { body: a });
      if (r.reseller) setReseller(r.reseller);
      return !!r.reseller;
    },
  }), [ready, user, orders, now, pay, reseller, partner, credit, invite, loadMe, loadMine]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAccount() {
  const a = useContext(Ctx);
  if (!a) throw new Error("useAccount must be used inside <AccountProvider>");
  return a;
}

/** One order, fetched from the server and refreshed every few seconds until it is complete. */
export function useOrder(code: string) {
  const { user, ready } = useAccount();
  const [order, setOrder] = useState<Order | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");
  const load = useCallback(async () => {
    const r = await api<{ order: Order }>(`/api/orders/${encodeURIComponent(code)}`);
    if (r.order) { setOrder(r.order); setState("ok"); } else setState("missing");
    return r.order;
  }, [code]);
  useEffect(() => {
    if (!ready) return;
    if (!user) { setState("missing"); return; }
    let stop = false;
    let t: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const o = await load();
      if (!stop && o && (o.status === "paid" || o.status === "activating")) t = setTimeout(tick, 5000);
    };
    tick();
    return () => { stop = true; clearTimeout(t); };
  }, [ready, user, load]);
  return { order, state, reload: load };
}
