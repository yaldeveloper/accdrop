"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fa, faDate, money } from "@/lib/format";
import { api } from "./account";
import { useStore } from "./store";

type Rival = { shop: string; price: number; at: string; source: "auto" | "manual" | "snapshot"; inStock?: boolean; error?: string };
type Row = {
  key: string; productId: string; plan: string; type: string; name: string; label: string; out: boolean;
  costUsd: number | null; cost: number | null; costSource: "supplier" | "code" | "manual" | null;
  price: number; rival: Rival | null; rivals: Rival[]; minProfit: number | null; minProfitSet: boolean; ruleText: string;
  floor: number | null; target: number | null; profit: number | null; profitNow: number | null; change: boolean;
  status: "rival_below_floor" | "below_floor" | "above_rival" | "ok" | "no_cost";
};
type Data = { rate: number; rows: Row[]; readAt: string | null; shops: string[]; defaults: { margin: number; min: number } };

const STATUS: Record<Row["status"], [string, string]> = {
  above_rival: ["ارزان‌تر کردن تا زیر رقیب", "warn"],
  below_floor: ["زیر حداقل سود", "bad"],
  rival_below_floor: ["رقیب زیر حداقل سود ما", "bad"],
  ok: ["مناسب", "ok"],
  no_cost: ["هزینه نامعلوم", "muted"],
};
const SOURCE: Record<Rival["source"], string> = { auto: "خودکار", manual: "دستی", snapshot: "بررسی ۸ دی" };
const toNum = (s: string) => { const v = Number(s.replace(/[٬,\s]/g, "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))); return s.trim() === "" ? null : Number.isFinite(v) ? v : NaN; };

/** Smart pricing: suggested prices from today's cost, the minimum profit and the cheapest rival, approved by hand. */
export function AdminPricing() {
  const { notify } = useStore();
  const [d, setD] = useState<Data | null>(null);
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const load = useCallback(async () => { const r = await api<Data>("/api/admin/pricing"); if (r.rows) setD(r); }, []);
  useEffect(() => { load(); }, [load]);
  const waiting = useMemo(() => (d?.rows ?? []).filter((r) => r.change), [d]);
  const list = useMemo(() => (d?.rows ?? []).filter((r) => (all || r.change || r.status === "rival_below_floor") && (!q || `${r.name} ${r.label}`.toLowerCase().includes(q.toLowerCase()))), [d, all, q]);
  if (!d) return <p className="muted">…</p>;

  const post = async (b: Record<string, unknown>) => {
    setBusy(true);
    const r = await api<Data & { done?: string[]; read?: { ok: number; failed: number } }>("/api/admin/pricing", { body: b });
    setBusy(false);
    if (r.error) { notify("ذخیره نشد: " + r.error); return null; }
    if (r.rows) setD(r);
    return r;
  };
  const apply = async (keys: string[]) => {
    if (!keys.length) return;
    const r = await post({ action: "apply", items: keys.map((key) => ({ key })) });
    if (r?.done) { notify(`${fa(r.done.length)} قیمت روی سایت رفت`); setPick(new Set()); }
  };
  const toggle = (k: string) => setPick((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  return (
    <>
      <header className="dash-h">
        <h1>قیمت‌گذاری هوشمند</h1>
        <p className="muted">برای هر گزینه: هزینه‌ی امروز (تتر {money(d.rate)} تومان)، قیمت ما، ارزان‌ترین رقیب و قیمت پیشنهادی. پیشنهاد کمی زیر ارزان‌ترین رقیب است و هیچ‌وقت از «هزینه + حداقل سود» پایین‌تر نمی‌رود. تا تأیید نکنی، هیچ قیمتی عوض نمی‌شود. قیمت تأییدشده به تومان ثابت می‌ماند و اگر هزینه یا تتر جابه‌جا شود، پیشنهاد تازه این‌جا می‌آید.</p>
      </header>
      <div className="sup-top">
        <div className="dash-sec sup-stat"><small className="muted">پیشنهاد در انتظار تأیید</small><b className="num">{fa(waiting.length)}</b></div>
        <div className="dash-sec sup-stat"><small className="muted">قیمت رقبا</small><b>{d.readAt ? faDate(new Date(d.readAt).getTime()) : "هنوز خوانده نشده"}</b>
          <small className="muted">خودکار از {d.shops.join("، ")}؛ بقیه را دستی وارد کن. <button className="link" disabled={busy} onClick={async () => { const r = await post({ action: "read" }); if (r?.read) notify(`${fa(r.read.ok)} قیمت خوانده شد${r.read.failed ? `، ${fa(r.read.failed)} خطا` : ""}`); }}>الان بخوان</button></small></div>
        <div className="dash-sec sup-stat"><small className="muted">حداقل سود پیش‌فرض</small><b className="num">{fa(Math.round(d.defaults.margin * 100))}٪ هزینه</b><small className="muted">و دست‌کم {money(d.defaults.min)} تومان</small></div>
      </div>
      <div className="adm-row" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", margin: "12px 0" }}>
        <button className="btn btn-ink" disabled={busy || !pick.size} onClick={() => apply([...pick])}>تأیید {fa(pick.size)} مورد انتخاب‌شده</button>
        <button className="btn btn-paper" disabled={busy || !waiting.length} onClick={() => apply(waiting.map((r) => r.key))}>تأیید همه‌ی پیشنهادها ({fa(waiting.length)})</button>
        <label className="ap-chk"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> همه‌ی گزینه‌ها را نشان بده</label>
        <input className="adm-in sup-q" style={{ maxWidth: 260 }} placeholder="جست‌وجو" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!list.length && <div className="dash-sec"><p className="muted">{all ? "گزینه‌ای پیدا نشد." : "پیشنهاد تازه‌ای نیست؛ قیمت‌ها با قانون‌ها می‌خوانند."}</p></div>}
      {!!list.length && (
        <div className="sup-tbl-w">
          <table className="sup-tbl">
            <thead><tr><th /><th>گزینه</th><th>هزینه</th><th>قیمت ما</th><th>ارزان‌ترین رقیب</th><th>حداقل سود</th><th>پیشنهاد</th><th>وضعیت</th><th /></tr></thead>
            <tbody>
              {list.map((r) => {
                const [st, cls] = STATUS[r.status];
                return (
                  <tr key={r.key} className={r.out ? "off" : ""}>
                    <td>{r.change && <input type="checkbox" checked={pick.has(r.key)} onChange={() => toggle(r.key)} aria-label="انتخاب" />}</td>
                    <td><b>{r.name}</b><small className="muted">{r.label}{r.out ? " • ناموجود" : ""}</small></td>
                    <td className="num">{r.cost === null ? "—" : money(r.cost)}<small className="muted">{r.costUsd === null ? "" : `${fa(r.costUsd)} دلار • ${r.costSource === "supplier" ? "تأمین‌کننده" : r.costSource === "manual" ? "دستی" : "کد"}`}</small></td>
                    <td className="num">{money(r.price)}<small className="muted">{r.profitNow === null ? "" : `سود ${money(r.profitNow)}`}</small></td>
                    <td className="num">{r.rival ? money(r.rival.price) : "—"}<small className="muted">{r.rival ? `${r.rival.shop} • ${SOURCE[r.rival.source]}` : "بدون قیمت رقیب"}</small></td>
                    <td className="num">{r.minProfit === null ? "—" : money(r.minProfit)}<small className="muted">{r.ruleText}</small></td>
                    <td className="num">{r.change && r.target !== null ? <b>{money(r.target)}</b> : "—"}<small className="muted">{r.change && r.profit !== null ? `سود ${money(r.profit)}` : ""}</small></td>
                    <td><span className={cls}>{st}</span></td>
                    <td>
                      {r.change && <button className="link" disabled={busy} onClick={() => apply([r.key])}>تأیید</button>}{" "}
                      <button className="link" onClick={() => setEdit(edit === r.key ? null : r.key)}>{edit === r.key ? "بستن" : "قانون"}</button>
                      {edit === r.key && <RuleForm row={r} busy={busy} onSave={async (b) => { const x = await post({ action: "rule", key: r.key, ...b }); if (x) { notify("ذخیره شد"); setEdit(null); } }} />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function RuleForm({ row, busy, onSave }: { row: Row; busy: boolean; onSave: (b: Record<string, unknown>) => void }) {
  const [min, setMin] = useState(row.minProfitSet && row.minProfit !== null ? String(row.minProfit) : "");
  const [rival, setRival] = useState(row.rivals.find((x) => x.source === "manual")?.price.toString() ?? "");
  const [note, setNote] = useState(row.rivals.find((x) => x.source === "manual")?.shop ?? "");
  const [cost, setCost] = useState(row.costSource === "manual" && row.costUsd !== null ? String(row.costUsd) : "");
  const save = () => {
    const m = toNum(min), rv = toNum(rival), c = toNum(cost);
    if ([m, rv, c].some((v) => Number.isNaN(v))) return;
    onSave({ minProfit: m, rivalPrice: rv, rivalNote: note, ...(row.costSource !== "supplier" ? { costUsd: c } : {}) });
  };
  return (
    <div className="dash-sec" style={{ marginTop: 8, display: "grid", gap: 6, minWidth: 220 }}>
      <label><small className="muted">حداقل سود (تومان؛ خالی = پیش‌فرض)</small><input className="adm-in ltr num" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} /></label>
      <label><small className="muted">قیمت رقیب که خودت دیدی (تومان)</small><input className="adm-in ltr num" inputMode="numeric" value={rival} onChange={(e) => setRival(e.target.value)} /></label>
      <label><small className="muted">نام فروشگاه رقیب</small><input className="adm-in" value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {row.costSource !== "supplier" && <label><small className="muted">هزینه (دلار؛ وقتی تأمین‌کننده نمی‌گوید)</small><input className="adm-in ltr num" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} /></label>}
      {row.rivals.filter((x) => x.source === "auto").map((x) => <small key={x.shop + x.at} className="muted">{x.shop}: {x.error ? `خطا (${x.error})` : `${money(x.price)}${x.inStock === false ? " • ناموجود" : ""}`} • {faDate(new Date(x.at).getTime())}</small>)}
      <button className="btn btn-ink" disabled={busy} onClick={save}>ذخیره</button>
    </div>
  );
}
