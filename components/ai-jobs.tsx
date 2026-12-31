"use client";

import Link from "next/link";
import type { AiJob, AiTool } from "@/lib/ai-jobs";
import { itemOf, track } from "@/lib/analytics";
import { fa, money } from "@/lib/format";
import { Icon } from "./brand";
import { Price, ProductLogo } from "./ui";

const two = (n: number) => fa(String(n).padStart(2, "0"));
const dirOf = (s: string) => (/[\u0600-\u06FF]/.test(s) ? "rtl" : "ltr");

/** The home page's AI jobs: every job at once, each with the tools in stock that do it at today's price, one tap from the
 *  product. A grid on wide screens, a row that scrolls sideways on phones. */
export function AiJobs({ jobs, all }: { jobs: AiJob[]; all: string }) {
  const buy = (t: AiTool) => track("select_item", { item_list_name: "home_ai_jobs", items: [itemOf(t)] });
  return (
    <section className="sec aj" aria-labelledby="aj-h">
      <div className="sec-h">
        <div><h2 id="aj-h">هوش مصنوعی، برای هر کاری</h2><p>ابزار هر کار، با قیمت امروز</p></div>
        <Link className="more" href={all}>همه ابزارها</Link>
      </div>
      <ul className="aj-g">
        {jobs.map((j, i) => (
          <li key={j.kind} className="aj-j">
            <span className="aj-c" aria-hidden="true">{two(i + 1)}</span>
            <h3>{j.title}</h3>
            <p>{j.text}</p>
            <ul className="aj-t">{j.tools.map((t, k) => (
              <li key={t.id}>
                <Link href={t.href} className={k === 0 ? "aj-top" : undefined} onClick={() => buy(t)}
                  aria-label={`${t.name}، ${t.from ? "از " : ""}${money(t.price)} تومان`}>
                  <ProductLogo id={t.id} size={k === 0 ? 40 : 32} />
                  <b><bdi dir={dirOf(t.name)}>{t.name}</bdi></b>
                  <Price value={t.price} from={t.from} />
                  <Icon id="left" />
                </Link>
              </li>
            ))}</ul>
          </li>
        ))}
        <li className="aj-all"><Link href={all}><b>همه ابزارهای هوش مصنوعی</b><span>مقایسه قیمت و نسخه‌ها<Icon id="left" /></span></Link></li>
      </ul>
    </section>
  );
}
