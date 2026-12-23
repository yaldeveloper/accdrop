// «What do you want to do?»: goals that need more than one kind of service, and what each product does for them.
// Only products in stock are offered, so a goal shows what can be bought today and disappears when too little is left.
import { brandOf, familySoldOut, type Product, type Selection } from "./catalog";
import { productHref } from "./content";
import { termOf } from "./terms";
import { cheapest, entryVariant } from "./versions";

/** The exact option the cart gets: version, duration and price. */
export type GoalItem = Selection & { name: string; term: string; price: number; href: string; role: string };
export type Goal = { key: string; title: string; items: GoalItem[] };

/** For each goal: a product (by family) and its part in it, the most useful first. */
const GOALS: { key: string; title: string; parts: [string, string][] }[] = [
  { key: "slides", title: "ارائه بسازم", parts: [["gamma", "ساخت اسلاید از روی متن شما"], ["chatgpt", "نوشتن متن و چیدن سرفصل‌ها"], ["canva-pro", "طراحی تصویر و پوستر"], ["microsoft-365", "ویرایش نهایی در PowerPoint"]] },
  { key: "video", title: "ویدئو بسازم", parts: [["capcut", "تدوین ویدئو"], ["canva-pro", "طراحی کاور و پوستر"], ["chatgpt", "ایده و متن ویدئو"], ["elevenlabs", "ساخت صدای گوینده"]] },
  { key: "language", title: "زبان یاد بگیرم", parts: [["duolingo", "تمرین روزانه بدون تبلیغ"], ["chatgpt", "تمرین مکالمه و رفع اشکال"], ["grammarly", "اصلاح متن انگلیسی"]] },
  { key: "job", title: "کار بهتری پیدا کنم", parts: [["linkedin", "دیده شدن و پیام به کارفرما"], ["coursera", "یادگیری مهارت و گرفتن مدرک"], ["chatgpt", "نوشتن رزومه و آمادگی مصاحبه"]] },
  { key: "team", title: "با تیمم کار کنم", parts: [["zoom-pro", "جلسه آنلاین"], ["notion", "یادداشت و مدیریت پروژه"], ["microsoft-365", "Word، Excel و PowerPoint"]] },
  { key: "study", title: "بهتر درس بخوانم", parts: [["chatgpt", "توضیح درس و حل اشکال"], ["notion", "جزوه و برنامه درسی"], ["coursera", "دوره‌های دانشگاهی"], ["perplexity", "تحقیق با ذکر منبع"]] },
];
const SHOWN = 3;

export function goalKits(products: Product[]): Goal[] {
  return GOALS.map(({ key, title, parts }) => ({
    key, title,
    items: parts.flatMap(([id, role]): GoalItem[] => {
      const p = products.find((x) => brandOf(x) === id && !familySoldOut(x));
      if (!p) return [];
      const v = entryVariant(p), s = cheapest(v);
      return [{ ...s, name: v.name, term: termOf(v, s.plan), price: v.plans[s.plan]![s.type]!, href: `${productHref(v)}?plan=${s.plan}&type=${s.type}`, role }];
    }).slice(0, SHOWN),
  })).filter((g) => g.items.length > 1);
}
