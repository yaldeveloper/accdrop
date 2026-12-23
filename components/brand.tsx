import { BRAND_SPRITE } from "@/lib/sprite";
import { logoOf } from "@/lib/logos";
import { productById } from "@/lib/catalog";
import { SHELF_ICON, shelfOf } from "@/lib/shelves";
import type { CSSProperties } from "react";

/** Inline SVG symbols for the logo (#wm = Persian wordmark, #ig = «پ» glyph) and UI icons. Render once in the layout. */
export function Sprites() {
  return (
    <>
      <span style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }} dangerouslySetInnerHTML={{ __html: BRAND_SPRITE }} />
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></symbol>
        <symbol id="i-bag" viewBox="0 0 24 24"><path d="M6 7h12l1.2 12.2a1.6 1.6 0 0 1-1.6 1.8H6.4a1.6 1.6 0 0 1-1.6-1.8L6 7Z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></symbol>
        <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" /><path d="M4.5 21c.6-4 3.7-6.5 7.5-6.500s6.9 2.5 7.5 6.5" /></symbol>
        <symbol id="i-users" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.5-3.6 3.2-5.5 6.5-5.500s6 1.9 6.5 5.500M15.5 4.800a3.5 3.5 0 0 1 0 6.400M18 14.800c2 .7 3.2 2.5 3.5 5.2" /></symbol>
        <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></symbol>
        <symbol id="i-arrow" viewBox="0 0 24 24"><path d="M19 12H5m6-6-6 6 6 6" /></symbol>
        <symbol id="i-back" viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6" /></symbol>
        <symbol id="i-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></symbol>
        <symbol id="i-left" viewBox="0 0 24 24"><path d="m15 6-6 6 6 6" /></symbol>
        <symbol id="i-home" viewBox="0 0 24 24"><path d="M4 10.5 12 4l8 6.500V19a1.5 1.5 0 0 1-1.5 1.500h-13A1.5 1.5 0 0 1 4 19v-8.500Z" /><path d="M9.5 20.500V14h5v6.5" /></symbol>
        <symbol id="i-grid" viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></symbol>
        <symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" /></symbol>
        <symbol id="i-filter" viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></symbol>
        <symbol id="i-receipt" viewBox="0 0 24 24"><path d="M6 3.500h12v17l-2.4-1.6-2.4 1.6-2.4-1.6-2.4 1.600L6 20.500v-17Z" /><path d="M9 8.500h6M9 12.500h6" /></symbol>
        <symbol id="i-lock" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9.5" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></symbol>
        <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></symbol>
        <symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.500L19 7.5" /></symbol>
        <symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.500V12l3 2" /></symbol>
        <symbol id="i-chat" viewBox="0 0 24 24"><path d="M4 5.500A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.500v9a1.5 1.5 0 0 1-1.5 1.500H9l-5 4V5.500Z" /><path d="M8.5 10h7" /></symbol>
        <symbol id="i-box" viewBox="0 0 24 24"><path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" /><path d="m3 8 9 5 9-5M12 13v8" /></symbol>
        <symbol id="i-copy" viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="12" height="12" rx="2" /><path d="M15.5 5.500v-.5a1.5 1.5 0 0 0-1.5-1.500H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.500h.5" /></symbol>
        <symbol id="i-eye" viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /></symbol>
        <symbol id="i-eye-off" viewBox="0 0 24 24"><path d="M4 4l16 16M9.9 5.800A9 9 0 0 1 12 5.500c6 0 9.5 6.5 9.5 6.500a16 16 0 0 1-2.7 3.400M6.3 7.500A15 15 0 0 0 2.5 12S6 18.5 12 18.500c1.5 0 2.9-.4 4-1" /></symbol>
        <symbol id="i-trash" viewBox="0 0 24 24"><path d="M4.5 7h15M9.5 7V4.500h5V7M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.500h6.400a1.5 1.5 0 0 0 1.5-1.500l.8-12M10 11v5.500M14 11v5.5" /></symbol>
        <symbol id="i-tag" viewBox="0 0 24 24"><path d="M3.5 12.200V5a1.5 1.5 0 0 1 1.5-1.500h7.200a1.5 1.5 0 0 1 1 .4l7 7a1.5 1.5 0 0 1 0 2.200l-7 7a1.5 1.5 0 0 1-2.2 0l-7-7a1.5 1.5 0 0 1-.5-.9Z" /><circle cx="8" cy="8" r="1.2" /></symbol>
        <symbol id="i-refresh" viewBox="0 0 24 24"><path d="M20 5v5h-5M4 19v-5h5" /><path d="M19.5 10A8 8 0 0 0 5.6 7.500M4.5 14a8 8 0 0 0 13.9 2.5" /></symbol>
        <symbol id="i-mail" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></symbol>
        <symbol id="i-key" viewBox="0 0 24 24"><circle cx="8" cy="15.5" r="4" /><path d="m11 12.5 8.5-8.500M16 7.500l3 3" /></symbol>
        <symbol id="i-gift" viewBox="0 0 24 24"><path d="M4 11h16v9.500H4zM3 7.500h18V11H3zM12 7.500v13M12 7.500S11 3.5 8.5 3.5 6.5 7.5 12 7.500Zm0 0s1-4 3.5-4 2 4-3.5 4Z" /></symbol>
        <symbol id="i-image" viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m4 17 5-4 3 2.5 3.5-3.5 5 4.5" /></symbol>
        <symbol id="i-alert" viewBox="0 0 24 24"><path d="M12 4 2.8 19.500h18.400L12 4Z" /><path d="M12 10v4.500M12 17v.1" /></symbol>
        <symbol id="i-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8v.1" /></symbol>
        <symbol id="i-card" viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h3" /></symbol>
        <symbol id="i-coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" /><path d="M8.5 9h7M12 9v7.5" /></symbol>
        <symbol id="i-spark" viewBox="0 0 24 24"><path d="M11 4c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7ZM18.5 15.500v5M16 18h5" /></symbol>
        <symbol id="i-pen" viewBox="0 0 24 24"><path d="m4 20 1-4.500L16 4.500a1.8 1.8 0 0 1 2.5 0l1 1a1.8 1.8 0 0 1 0 2.500L8.5 19 4 20ZM14 6.500l3.5 3.5" /></symbol>
        <symbol id="i-music" viewBox="0 0 24 24"><circle cx="7" cy="17.5" r="3" /><circle cx="17" cy="15.5" r="3" /><path d="M10 17.500V6l10-2v11.5" /></symbol>
        <symbol id="i-book" viewBox="0 0 24 24"><path d="M12 6.500C10 5 7 4.5 3.5 4.500v13.500c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.500C17 4.5 14 5 12 6.500Zm0 0V20" /></symbol>
        <symbol id="i-monitor" viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="11.5" rx="2" /><path d="M9 20h6M12 16v4" /></symbol>
        <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></symbol>
        <symbol id="i-logout" viewBox="0 0 24 24"><path d="M14 4.500H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.500h8M10 12h10.500M17 8l4 4-4 4" /></symbol>
        <symbol id="i-star" viewBox="0 0 24 24"><path d="m12 4 2.5 5.1 5.5.8-4 3.9.9 5.500L12 16.7 7.1 19.300l.9-5.5-4-3.9 5.5-.8L12 4Z" /></symbol>
      </svg>
    </>
  );
}

/** A product's own mark in one colour, for the large cropped sign on its page. */
export function ProductMark({ id, className = "" }: { id: string; className?: string }) {
  const p = productById(id);
  const src = logoOf(p);
  if (!src) return <Icon id={SHELF_ICON[shelfOf(p)]} className={className} />;
  return <span className={className} style={{ "--u": `url(${src})` } as CSSProperties} aria-hidden="true" />;
}

/** The square dots of the AccDrop letters, scattered. */
export function Pixels({ className = "" }: { className?: string }) {
  return (
    <svg className={`px ${className}`} viewBox="0 0 154 101" aria-hidden="true">
      <path d="M0 0h44v44H0zM88 0h44v44H88zM44 44h44v44H44zM132 44h22v22h-22zM44 88h66v13H44z" />
    </svg>
  );
}

export function Wordmark({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <svg className={`wm ${className}`} style={style} aria-hidden="true"><use href="#wm" /></svg>;
}

export function Glyph({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <svg className={`ig ${className}`} style={style} aria-hidden="true"><use href="#ig" /></svg>;
}

export function Icon({ id, className = "", style }: { id: string; className?: string; style?: CSSProperties }) {
  return <svg className={`i ${className}`} style={style} aria-hidden="true"><use href={`#i-${id}`} /></svg>;
}

/** The brand signature: the three drop-dots of «پ». */
export function Dots({ size = 5, color }: { size?: number; color?: string }) {
  const style = { "--d": `${size}px`, ...(color ? { "--c": color } : {}) } as CSSProperties;
  return <span className="dots" style={style} aria-hidden="true"><i /><i /><i /></span>;
}

export function Eyebrow({ children, dotColor, start = true }: { children: string; dotColor?: string; start?: boolean }) {
  return (
    <div className="eyebrow" style={start ? { justifyContent: "flex-start", direction: "rtl" } : undefined}>
      <Dots color={dotColor} />
      <span className={/[\u0600-\u06FF]/.test(children) ? "fa" : "en"}>{children}</span>
    </div>
  );
}

/** The authentic logo of a product, in its own colours. Products we have no logo for show their category's icon. */
export function BrandLogo({ id, size = 24, className = "", label }: { id: string; size?: number; className?: string; label?: string }) {
  const p = productById(id);
  const src = logoOf(p);
  if (!src) return <Icon id={SHELF_ICON[shelfOf(p)]} className={`blogo ${className}`} style={{ width: size, height: size }} />;
  // eslint-disable-next-line @next/next/no-img-element -- tiny local SVGs; next/image does not optimise SVG
  return <img className={`blogo ${className}`} src={src} width={size} height={size} alt={label ?? ""} decoding="async" />;
}
