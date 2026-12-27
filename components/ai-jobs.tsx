"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import type { AiJob, AiKind, AiTool } from "@/lib/ai-jobs";
import { itemOf, track } from "@/lib/analytics";
import { fa, money } from "@/lib/format";
import { Icon } from "./brand";
import { Price, ProductLogo } from "./ui";

const TIME = 7000; // ms on each job while it moves by itself
const two = (n: number) => fa(String(n).padStart(2, "0"));
const dirOf = (s: string) => (/[\u0600-\u06FF]/.test(s) ? "rtl" : "ltr");

/** What the tool hands back for the prompt, drawn in CSS: an idea of the result, not a screenshot of the product. */
const RESULT: Record<AiKind, ReactNode> = {
  write: (
    <div className="aj-txt">
      <p>از امروز، یک گوشه‌ی دنج تازه در محله دارید.</p>
      <p>قهوه‌ی تازه‌دم، کیک خانگی و آهنگی که دوستش دارید.</p>
      <p>اولین فنجان، مهمان ما. #افتتاحیه</p>
    </div>
  ),
  research: (
    <div className="aj-res">
      <div className="aj-bars"><i style={{ "--w": "94%" } as CSSProperties} /><i style={{ "--w": "78%" } as CSSProperties} /><i style={{ "--w": "86%" } as CSSProperties} /><i style={{ "--w": "52%" } as CSSProperties} /></div>
      <ol className="aj-src">
        <li><b>۱</b>مقایسه‌ی ۱۲ مدل در بازار</li>
        <li><b>۲</b>نقد و بررسی کاربران</li>
        <li><b>۳</b>جدول قیمت امروز</li>
      </ol>
    </div>
  ),
  video: (
    <div className="aj-vid">
      <div className="aj-frame"><span className="aj-play" /><em>سلام! امروز می‌خوام یه ترفند ساده نشونتون بدم</em></div>
      <div className="aj-tl"><i /><i /><i /><i /><b /></div>
    </div>
  ),
  design: (
    <div className="aj-des">
      <div className="aj-poster"><small>فقط جمعه و شنبه</small><b>حراج</b><span>تا ٪۴۰ تخفیف</span></div>
      <div className="aj-sw"><i /><i /><i /><i /></div>
    </div>
  ),
  slides: (
    <div className="aj-sl">
      <div className="aj-deck"><b>انرژی خورشیدی</b><div className="aj-chart"><i /><i /><i /><i /><i /></div></div>
      <div className="aj-thumbs">{[1, 2, 3, 4].map((i) => <i key={i} />)}</div>
    </div>
  ),
  voice: (
    <div className="aj-voi">
      <div className="aj-wave">{Array.from({ length: 36 }, (_, i) => <i key={i} style={{ "--h": `${22 + ((i * 37) % 70)}%`, "--d": `${(i % 9) * 70}ms` } as CSSProperties} />)}</div>
      <p><b>۰:۱۲</b> صدای «آرام»، فارسی</p>
    </div>
  ),
  code: (
    <pre className="aj-code en" dir="ltr">
      <code><b>{"<button"}</b>{" className="}<s>{'"buy"'}</s><b>{">"}</b>{"\n  "}خرید{"\n"}<b>{"</button>"}</b>{"\n\n"}<b>.buy</b>{":hover {\n  transform: "}<s>scale(1.04)</s>{";\n}"}</code>
    </pre>
  ),
};

/** The home page's jobs slider: what you can make with AI, and the tool in stock for each, at today's price. Moves by itself
 *  until the visitor chooses; waits under the pointer or off screen. */
export function AiJobs({ jobs }: { jobs: AiJob[] }) {
  const box = useRef<HTMLElement>(null), tabs = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(false);
  const [rest, setRest] = useState(true);
  const [moved, setMoved] = useState(false);
  const job = jobs[at], [main, ...more] = job.tools, n = jobs.length;

  const go = (i: number) => { setMoved(true); setAt((i + n) % n); };
  const pick = (i: number) => { setAuto(false); go(i); };

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(([e]) => setRest(e.intersectionRatio < 0.35), { threshold: [0, 0.35] });
    io.observe(box.current!);
    setAuto(!still && n > 1);
    return () => io.disconnect();
  }, [n]);
  // Keep the open tab in view inside its own row, without moving the page.
  useEffect(() => {
    const row = tabs.current, on = row?.children[at] as HTMLElement | undefined;
    if (moved && row && on) row.scrollBy({ left: on.getBoundingClientRect().left + on.offsetWidth / 2 - row.getBoundingClientRect().left - row.clientWidth / 2, behavior: "smooth" });
  }, [at, moved]);

  const from = useRef<[number, number] | null>(null);
  const swipe = (e: React.PointerEvent) => {
    const [x, y] = from.current ?? [e.clientX, e.clientY];
    from.current = null;
    if (e.pointerType !== "mouse" && Math.abs(e.clientX - x) > 44 && Math.abs(e.clientX - x) > Math.abs(e.clientY - y) * 1.4) pick(at + (e.clientX > x ? 1 : -1)); // right to left
  };
  const buy = (t: AiTool) => track("select_item", { item_list_name: "home_ai_jobs", items: [itemOf(t)] });
  const run = { animationPlayState: rest ? "paused" : "running", animationDuration: `${TIME}ms` } as CSSProperties;

  return (
    <section className={`sec aj ${moved ? "aj-go" : ""}`} ref={box} aria-labelledby="aj-h" aria-roledescription="اسلایدر"
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setRest(true); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setRest(false); }}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setAuto(false); }}>
      <div className="aj-h">
        <div>
          <span className="aj-k">هوش مصنوعی، به زبان کار</span>
          <h2 id="aj-h">با هوش مصنوعی چی می‌سازید؟</h2>
          <p>کارتان را انتخاب کنید؛ ابزار مناسبش را با قیمت امروز می‌بینید.</p>
        </div>
        <div className="aj-ar">
          <button type="button" onClick={() => setAuto(!auto)} aria-label={auto ? "توقف حرکت خودکار" : "شروع حرکت خودکار"}><span className={auto ? "ic-pause" : "ic-play"} aria-hidden="true" /></button>
          <button type="button" onClick={() => pick(at - 1)} aria-label="کار قبلی"><Icon id="left" className="aj-flip" /></button>
          <button type="button" onClick={() => pick(at + 1)} aria-label="کار بعدی"><Icon id="left" /></button>
        </div>
      </div>

      <div className="aj-n" ref={tabs} role="tablist" aria-label="کارها">
        {jobs.map((j, i) => (
          <button type="button" role="tab" key={j.kind} id={`aj-t-${j.kind}`} aria-selected={i === at} aria-controls="aj-p" onClick={() => pick(i)}>
            <small>{two(i + 1)}</small>{j.tab}
            {i === at && auto && <i style={run} onAnimationEnd={() => go(at + 1)} aria-hidden="true" />}
          </button>
        ))}
      </div>

      <div className="aj-p" id="aj-p" role="tabpanel" aria-labelledby={`aj-t-${job.kind}`} key={job.kind}>
        <div className="aj-i">
          <span className="aj-c" aria-hidden="true"><b>{two(at + 1)}</b> / {two(n)}</span>
          <h3>{job.title}</h3>
          <p>{job.text}</p>
          <div className="aj-m">
            <ProductLogo id={main.id} size={56} />
            <div><b><bdi dir={dirOf(main.name)}>{main.name}</bdi></b><Price value={main.price} from={main.from} /></div>
            <Link className="btn btn-main" href={main.href} onClick={() => buy(main)} aria-label={`خرید ${main.name}، ${main.from ? "از " : ""}${money(main.price)} تومان`}>
              خرید<Icon id="left" />
            </Link>
          </div>
          {more.length > 0 && (
            <div className="aj-o">
              <span>یا با</span>
              <ul>{more.map((t) => (
                <li key={t.id}><Link href={t.href} onClick={() => buy(t)}><ProductLogo id={t.id} size={30} /><b><bdi dir={dirOf(t.name)}>{t.name}</bdi></b><Price value={t.price} from={t.from} /></Link></li>
              ))}</ul>
            </div>
          )}
        </div>

        <div className={`aj-s aj-${job.kind}`} aria-hidden="true" onPointerDown={(e) => { from.current = [e.clientX, e.clientY]; }} onPointerUp={swipe} onPointerCancel={() => { from.current = null; }}>
          <div className="aj-bar"><span><i /><i /><i /></span><ProductLogo id={main.id} size={24} /><b dir={dirOf(main.name)}>{main.name}</b></div>
          <div className="aj-w">
            <div className="aj-q"><span>{job.prompt}</span></div>
            <div className="aj-think"><i /><i /><i /></div>
            <div className="aj-a">{RESULT[job.kind]}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
