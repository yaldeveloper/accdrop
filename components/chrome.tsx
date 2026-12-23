"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { shelves, SHELF_ICON } from "@/lib/shelves";
import { fa } from "@/lib/format";
import { Icon, Wordmark } from "./brand";
import { ChatWidget, openChat } from "./chat";
import { CartDrawer } from "./cart";
import { Footer } from "./footer";
import { SearchDialog } from "./search";
import { useAccount } from "./account";
import { useStore } from "./store";
import { TrackPages } from "./track";

/** Site-wide shell shared by every page. */
export function SiteChrome({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip" href="#content">رفتن به محتوای صفحه</a>
      <Header />
      <div id="content" tabIndex={-1}>{children}</div>
      <Footer />
      <BottomNav />
      <CartDrawer />
      <SearchDialog />
      <ChatWidget />
      <Toast />
      <TrackPages />
    </>
  );
}

function CartButton() {
  const { cart, openCart } = useStore();
  return (
    <button type="button" className="icon-btn hd-cart" onClick={openCart} aria-label={cart.length ? `سبد خرید، ${fa(cart.length)} مورد` : "سبد خرید"}>
      <Icon id="bag" />{cart.length > 0 && <span className="hd-n num" aria-hidden="true">{fa(cart.length)}</span>}
    </button>
  );
}

function Header() {
  const { openSearch } = useStore();
  const { user } = useAccount();
  return (
    <header className="hd2">
      <div className="wrap">
        <Link href="/" className="hd-logo" aria-label="اک‌دراپ، صفحه اصلی"><Wordmark /></Link>
        <CategoryMenu />
        <button type="button" className="hd-search" onClick={openSearch}><Icon id="search" /><span>جستجوی سرویس، مثلاً ChatGPT یا اسپاتیفای</span></button>
        <nav className="hd-links" aria-label="دسترسی سریع">
          <Link href="/account/orders">پیگیری سفارش</Link>
          <button type="button" onClick={openChat}>پشتیبانی</button>
        </nav>
        <div className="hd-tools">
          <button type="button" className="icon-btn hd-s" onClick={openSearch} aria-label="جستجو"><Icon id="search" /></button>
          <button type="button" className="icon-btn hd-help" onClick={openChat} aria-label="گفتگو با پشتیبانی"><Icon id="chat" /></button>
          <Link className="btn btn-line btn-sm hd-acc" href={user ? "/account" : "/login"}><Icon id="user" />{user ? user.name.split(" ")[0] || "حساب من" : "ورود"}</Link>
          <CartButton />
        </div>
      </div>
    </header>
  );
}

/** Desktop: every category with its count, opened by click and closed by Escape, a click elsewhere or leaving it by keyboard. */
function CategoryMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); box.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", away); document.addEventListener("focusin", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("focusin", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="hd-cat" ref={box}>
      <button type="button" aria-expanded={open} aria-controls="hd-cats" onClick={() => setOpen(!open)}><Icon id="grid" />سرویس‌ها<Icon id="down" className="dn" /></button>
      <div id="hd-cats" className="hd-pop" hidden={!open}>
        <ul>
          {shelves().map((s) => (
            <li key={s.key}><Link href={`/services?c=${s.key}`} onClick={() => setOpen(false)}><Icon id={SHELF_ICON[s.key]} /><span>{s.title}</span><small className="num">{fa(s.count)}</small></Link></li>
          ))}
        </ul>
        <Link className="hd-all" href="/services" onClick={() => setOpen(false)}>همه سرویس‌ها<Icon id="left" /></Link>
      </div>
    </div>
  );
}

/** Phones only. Hidden by CSS on pages that have their own purchase bar (product, checkout, payment). */
function BottomNav() {
  const { openSearch, searchOpen } = useStore();
  const { user } = useAccount();
  const path = usePathname();
  if (path.startsWith("/admin")) return null;
  const orders = path.startsWith("/account/orders") || path.startsWith("/orders/");
  const item = (href: string, icon: string, label: string, on: boolean) => (
    <Link href={href} className={on && !searchOpen ? "on" : ""} aria-current={on ? "page" : undefined}><Icon id={icon} />{label}</Link>
  );
  return (
    <nav className="bnav" aria-label="منوی اصلی">
      {item("/", "home", "خانه", path === "/")}
      {item("/services", "grid", "سرویس‌ها", path === "/services")}
      <button type="button" className={searchOpen ? "on" : ""} onClick={openSearch}><Icon id="search" />جستجو</button>
      {item("/account/orders", "receipt", "سفارش‌ها", orders)}
      {item(user ? "/account" : "/login", "user", user ? "حساب من" : "ورود", !orders && (path.startsWith("/account") || path === "/login"))}
    </nav>
  );
}

function Toast() {
  const { toast } = useStore();
  const [text, setText] = useState("");
  useEffect(() => { if (toast) setText(toast); }, [toast]); // keep the words while it fades out
  return <div className={`toast ${toast ? "on" : ""}`} role="status">{toast ? toast : <span aria-hidden="true">{text}</span>}</div>;
}
