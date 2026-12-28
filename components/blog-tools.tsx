"use client";

// The small interactive parts of an article: the reading progress bar, the contents list that follows the reader,
// and sharing. The article itself stays server-rendered; these only add to it.
import { useEffect, useState } from "react";
import { Icon } from "./brand";

/** A thin bar under the header that fills as the article is read. */
export function ReadingProgress({ target }: { target: string }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(target);
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), total = r.height - innerHeight * 0.6;
      setP(Math.min(1, Math.max(0, -r.top / Math.max(1, total))));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, [target]);
  return <div className="bp-prog" aria-hidden="true"><i style={{ transform: `scaleX(${p})` }} /></div>;
}

/** The article's sections; the one being read is marked. */
export function Toc({ items }: { items: { id: string; label: string }[] }) {
  const [on, setOn] = useState(items[0]?.id);
  useEffect(() => {
    const els = items.map((x) => document.getElementById(x.id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver((es) => {
      const seen = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (seen) setOn(seen.target.id);
    }, { rootMargin: "-20% 0px -70% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [items]);
  return <>{items.map((x, i) => <a key={x.id} href={`#${x.id}`} className={on === x.id ? "on" : ""} aria-current={on === x.id ? "location" : undefined}><span className="num">{(i + 1).toLocaleString("fa-IR")}</span>{x.label}</a>)}</>;
}

/** Share to Telegram, WhatsApp and X, the phone's own share sheet where there is one, or copy the link. */
export function ShareBar({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false), [native, setNative] = useState(false);
  useEffect(() => setNative(typeof navigator.share === "function"), []);
  const u = encodeURIComponent(url), t = encodeURIComponent(title);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ } };
  return (
    <div className="bp-share" role="group" aria-label="اشتراک‌گذاری مطلب">
      <span>اشتراک‌گذاری</span>
      <a href={`https://t.me/share/url?url=${u}&text=${t}`} target="_blank" rel="noopener noreferrer">تلگرام</a>
      <a href={`https://wa.me/?text=${t}%20${u}`} target="_blank" rel="noopener noreferrer">واتساپ</a>
      <a href={`https://x.com/intent/post?url=${u}&text=${t}`} target="_blank" rel="noopener noreferrer">X</a>
      {native && <button type="button" onClick={() => navigator.share({ title, url }).catch(() => {})}>بیشتر</button>}
      <button type="button" onClick={copy} aria-live="polite">{copied ? <><Icon id="check" /> کپی شد</> : "کپی لینک"}</button>
    </div>
  );
}
