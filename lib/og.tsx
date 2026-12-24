// Link-preview images (Open Graph / X card), drawn on the server with next/og: one frame for the shop, its pages, products and posts.
// next/og (satori) orders mixed Persian and Latin words unreliably and measures Persian words unjoined, so <Fa> lays out
// each word (or each run of Latin words) as its own box, right to left, with its letters already joined (og-shape.ts). Vazirmatn is used because Estedad's tables fail in satori,
// and its Arabic subset is listed first: with the Latin one first, satori shapes Persian with it and throws.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { CSSProperties } from "react";
import { shapeFa } from "./og-shape";

export const OG_SIZE = { width: 1200, height: 630 };
const INK = "#0B0C0E", LIME = "#B9F54A", MUTED = "#B4BAC4";

let fonts: Promise<{ name: string; data: Buffer; weight: 500 | 800; style: "normal" }[]> | null = null;
const loadFonts = () => (fonts ??= Promise.all((["arabic", "latin"] as const).flatMap((s) => ([800, 500] as const).map(async (weight) => ({
  name: "Vazirmatn", weight, style: "normal" as const, data: await readFile(join(process.cwd(), "assets/og", `vazirmatn-${s}-${weight}-normal.woff`)),
})))));

const svgUri = (svg: string, ink?: string) =>
  `data:image/svg+xml;base64,${Buffer.from(svg.replace(/<metadata>[\s\S]*?<\/metadata>/, "").replace(/currentColor/g, ink ?? "currentColor")).toString("base64")}`;
const pub = (path: string) => readFile(join(process.cwd(), "public", path), "utf8").catch(() => null);

/** A Persian comma after a Latin run is read after the whole run, so it is drawn at the run's left end. */
function latinRun(words: string[]) {
  const last = words[words.length - 1], mark = /[،؛]$/.exec(last)?.[0];
  if (!mark) return words;
  const out = [...words.slice(0, -1), last.slice(0, -1)];
  out[0] = mark + out[0];
  return out;
}

/** Persian text that may hold Latin names: words flow right to left, and a run of Latin words keeps its own order and may wrap. */
function Fa({ text, style }: { text: string; style?: CSSProperties }) {
  const runs: { latin: boolean; words: string[] }[] = [];
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const latin = /^[\x20-\x7E]+[،؛]?$/.test(w) && /[A-Za-z]/.test(w), last = runs[runs.length - 1];
    if (latin && last?.latin && !/[،؛]$/.test(last.words[last.words.length - 1])) last.words.push(w);
    else runs.push({ latin, words: [w] });
  }
  const gap = Math.round(Number(style?.fontSize ?? 40) * 0.26);
  return (
    <div style={{ display: "flex", flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "flex-start", columnGap: gap, ...style }}>
      {runs.map((r, i) => r.latin
        ? <div key={i} style={{ display: "flex", flexWrap: "wrap", columnGap: gap, flexShrink: 1, minWidth: 0 }}>{latinRun(r.words).map((w, j) => <span key={j}>{w}</span>)}</div>
        : <span key={i} style={{ whiteSpace: "nowrap", flexShrink: 0 }}>{shapeFa(r.words[0])}</span>)}
    </div>
  );
}

export type OgCard = {
  /** Big line: a product's name or a page's title. */
  title: string;
  /** Small line above the title. */
  kicker?: string;
  /** Line under the title, such as the price. */
  sub?: string;
  /** public/ path of an SVG mark shown on a white tile. */
  logo?: string | null;
  /** Letters on the tile when there is no logo. */
  monogram?: string;
};

export async function ogImage(c: OgCard) {
  const [wordmark, logo] = await Promise.all([pub("brand/wordmark-lime.svg"), c.logo ? pub(c.logo.replace(/^\//, "")) : null]);
  const tile = !!(logo || c.monogram), size = c.title.length > 40 ? 52 : c.title.length > 24 ? 60 : 72;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: INK, color: "#fff", fontFamily: "Vazirmatn" }}>
      <div style={{ display: "flex", flex: 1, flexDirection: "row-reverse", alignItems: "center", padding: "56px 72px 40px", gap: 56 }}>
        <div style={{ display: "flex", flex: 1, flexDirection: "column", alignItems: "flex-end", gap: 18 }}>
          {wordmark && <img src={svgUri(wordmark, "#fff")} height={52} width={Math.round(52 * 1003 / 314)} style={{ marginBottom: 22 }} />}
          {c.kicker && <Fa text={c.kicker} style={{ fontSize: 34, fontWeight: 500, color: MUTED }} />}
          <Fa text={c.title} style={{ fontSize: size, fontWeight: 800, lineHeight: 1.25, rowGap: 4 }} />
          {c.sub && <Fa text={c.sub} style={{ fontSize: 38, fontWeight: 800, color: LIME, marginTop: 6 }} />}
        </div>
        {tile && (
          <div style={{ display: "flex", width: 300, height: 300, background: logo ? "#fff" : LIME, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {logo ? <img src={svgUri(logo)} width={184} height={184} style={{ objectFit: "contain" }} />
              : <span style={{ fontSize: 120, fontWeight: 800, color: INK }}>{c.monogram}</span>}
          </div>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", background: LIME, color: INK, padding: "0 72px", height: 92 }}>
        <Fa text="پرداخت تومانی، تحویل در صفحه سفارش، گارانتی" style={{ fontSize: 30, fontWeight: 800 }} />
        <span style={{ fontSize: 32, fontWeight: 800, flexShrink: 0 }}>accdrop.ir</span>
      </div>
    </div>,
    { ...OG_SIZE, fonts: await loadFonts(), headers: { "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" } },
  );
}
