"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { money } from "@/lib/format";
import { BrandLogo, Icon } from "./brand";

/** A product's logo in the one container used everywhere. */
export function ProductLogo({ id, size = 48 }: { id: string; size?: number }) {
  return <span className="plogo" style={{ "--s": `${size}px` } as React.CSSProperties}><BrandLogo id={id} size={Math.round(size * 0.56)} /></span>;
}

export function Price({ value, from }: { value: number; from?: boolean }) {
  return <span className="price">{from ? <small>از</small> : null}<b>{money(value)}</b><small>تومان</small></span>;
}

export function EmptyState({ icon = "box", title, text, children }: { icon?: string; title: string; text?: string; children?: ReactNode }) {
  return <div className="empty-st"><Icon id={icon} /><h2>{title}</h2>{text ? <p>{text}</p> : null}{children}</div>;
}

export function Crumbs({ items }: { items: [label: string, href?: string][] }) {
  return (
    <nav className="crumbs" aria-label="مسیر صفحه">
      <Link href="/">خانه</Link>
      {items.map(([label, href]) => [
        <span key={`${label}/`} aria-hidden="true">/</span>,
        href ? <Link key={label} href={href}>{label}</Link> : <span key={label} aria-current="page">{label}</span>,
      ])}
    </nav>
  );
}

/** Copies a value and says so on the button itself, so the confirmation is where the customer is looking. */
export function CopyButton({ value, label = "کپی", className = "btn btn-line btn-sm" }: { value: string; label?: string; className?: string }) {
  const [state, setState] = useState<"" | "ok" | "fail">("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(value); } catch { ok = false; }
    setState(ok ? "ok" : "fail");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState(""), 2000);
  };
  return (
    <button type="button" className={className} onClick={copy}>
      <Icon id={state === "ok" ? "check" : "copy"} /><span aria-live="polite">{state === "ok" ? "کپی شد" : state === "fail" ? "کپی نشد" : label}</span>
    </button>
  );
}

/** A modal on the native <dialog>: focus stays inside, Escape and the backdrop close it, focus returns to the opener. */
export function Dialog({ open, onClose, label, kind, children, focusRef }: {
  open: boolean; onClose: () => void; label: string; kind: "side" | "sheet" | "search" | "menu"; children: ReactNode; focusRef?: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); focusRef?.current?.focus(); }
    if (!open && d.open) d.close();
  }, [open, focusRef]);
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events -- Escape is native
    <dialog ref={ref} className={`dlg dlg-${kind}`} aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dlg-in">{children}</div>
    </dialog>
  );
}

export function DialogHead({ title, onClose }: { title: string; onClose: () => void }) {
  return <div className="dlg-h"><h2>{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="بستن"><Icon id="x" /></button></div>;
}
