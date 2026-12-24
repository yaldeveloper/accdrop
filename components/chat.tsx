"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { fa, faDate } from "@/lib/format";
import { track } from "@/lib/analytics";
import { api, useAccount } from "./account";
import { Icon } from "./brand";

export type ChatMsg = { id: number; author: "user" | "admin"; body: string; at: number };
const SEEN = "accdrop-chat";
const QUICK = ["کدام پلن برای من مناسب است؟", "سفارش من چه زمانی تحویل می‌شود؟", "کارت به کارت چگونه انجام می‌شود؟", "در پرداخت مشکل دارم"];

/** Opens the chat from anywhere: window.dispatchEvent(new Event("ad-chat")). */
export const openChat = () => window.dispatchEvent(new Event("ad-chat"));

const time = (t: number) => new Date(t).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });

/** Floating live-chat widget for every visitor; messages go to /admin/chat. */
export function ChatWidget() {
  const path = usePathname();
  const { user } = useAccount();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [unread, setUnread] = useState(0);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);
  const last = useRef(0);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => { try { setStarted(localStorage.getItem(SEEN) === "1"); } catch { /* ignore */ } }, []);
  useEffect(() => {
    const on = () => { opener.current = document.activeElement as HTMLElement | null; setOpen(true); track("support_opened", { page: location.pathname }); };
    addEventListener("ad-chat", on);
    return () => removeEventListener("ad-chat", on);
  }, []);

  const poll = useCallback(async () => {
    const r = await api<{ messages: ChatMsg[]; unread: number }>(`/api/chat?after=${last.current}`);
    if (r.error || !r.messages) return;
    if (r.messages.length) {
      last.current = r.messages[r.messages.length - 1].id;
      setMsgs((m) => [...m, ...r.messages.filter((x) => !m.some((y) => y.id === x.id))]);
    }
    if (r.unread) setUnread((u) => u + r.unread);
  }, []);

  // Poll quickly while open; slowly in the background, only for visitors who have chatted before.
  useEffect(() => {
    if (!open && !started) return;
    poll();
    const t = setInterval(() => { if (!document.hidden) poll(); }, open ? 4000 : 30000);
    return () => clearInterval(t);
  }, [open, started, poll]);

  useEffect(() => { if (open) { setUnread(0); setTimeout(() => input.current?.focus(), 50); } else { opener.current?.focus(); opener.current = null; } }, [open]);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [msgs, open]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [open]);

  const send = async (body: string) => {
    const b = body.trim();
    if (!b || sending) return;
    setSending(true); setError("");
    const r = await api<{ message: ChatMsg }>("/api/chat", { body: { body: b, page: path } });
    setSending(false);
    if (r.error || !r.message) { setError(r.error === "too_many" ? "کمی صبر کنید و دوباره بفرستید." : "پیام ارسال نشد. دوباره تلاش کنید."); return; }
    setText("");
    last.current = Math.max(last.current, r.message.id);
    setMsgs((m) => [...m, r.message]);
    if (!started) { setStarted(true); try { localStorage.setItem(SEEN, "1"); } catch { /* ignore */ } }
  };

  if (path.startsWith("/admin")) return null;
  const now = Date.now();
  const online = (() => { const h = new Date(now).getUTCHours() + 3.5; const x = (h + 24) % 24; return x >= 9 && x < 24; })();

  return (
    <>
      <button className={`chat-fab ${open ? "hide" : ""}`} onClick={openChat} aria-label="گفتگو با پشتیبانی" aria-expanded={open}>
        <Icon id="chat" />
        <span>پشتیبانی</span>
        {unread > 0 && <i className="chat-badge num">{fa(unread)}</i>}
      </button>
      <section className={`chat ${open ? "on" : ""}`} role="dialog" aria-label="گفتگو با پشتیبانی" aria-hidden={!open} inert={!open}>
        <header className="chat-h">
          <div className="chat-av"><Icon id="chat" /><i className={online ? "on" : ""} /></div>
          <div><b>پشتیبانی اک‌دراپ</b><small>{online ? "ساعت پاسخگویی: ۹ صبح تا ۱۲ شب" : "خارج از ساعت کاری؛ از ۹ صبح پاسخ می‌دهیم"}</small></div>
          <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="بستن"><Icon id="x" /></button>
        </header>
        <div className="chat-list" ref={list} aria-live="polite">
          <div className="chat-m admin"><p>سلام{user?.name ? ` ${user.name}` : ""}! بین دو پلن مانده‌اید، منتظر تأیید رسید هستید یا سفارشتان مشکلی دارد؟ همین‌جا بنویسید؛ پشتیبان واقعی جواب می‌دهد.</p></div>
          {msgs.map((m, i) => {
            const day = i === 0 || new Date(msgs[i - 1].at).toDateString() !== new Date(m.at).toDateString();
            return (
              <div key={m.id} className="chat-row">
                {day && <small className="chat-day">{faDate(m.at, false)}</small>}
                <div className={`chat-m ${m.author}`}><p>{m.body}</p><small>{time(m.at)}</small></div>
              </div>
            );
          })}
          {!msgs.length && (
            <div className="chat-quick">{QUICK.map((q) => <button key={q} onClick={() => send(q)} disabled={sending}>{q}</button>)}</div>
          )}
        </div>
        {error && <p className="chat-err" role="alert">{error}</p>}
        <form className="chat-f" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <textarea ref={input} rows={1} value={text} placeholder="پیام خود را بنویسید" aria-label="پیام" maxLength={1500}
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }} />
          <button type="submit" className="btn btn-dark chat-go" disabled={!text.trim() || sending} aria-label="ارسال"><Icon id="arrow" /></button>
        </form>
        {!user && <small className="chat-foot">برای پیگیری سفارش، ابتدا <Link className="link" href={`/login?next=${encodeURIComponent(path)}`}>وارد حساب خود شوید</Link>.</small>}
      </section>
    </>
  );
}
