// Long-form, per-product copy for the product pages (SEO). Sample text; edit freely.
import type { Product } from "./catalog";

export type ProductContent = {
  /** URL slug, e.g. /chatgpt-plus */
  slug: string;
  /** Persian search name, used in titles: «خرید اکانت ChatGPT Plus» */
  faName: string;
  intro: string;
  forWho: string[];
  /** Small line above the h1; defaults to «خرید اکانت». */
  prefix?: string;
  /** Main search phrase for the title; defaults to «خرید اکانت {name}». */
  keyword?: string;
};

export const CONTENT: Record<string, ProductContent> = {
  tgpremium: { slug: "telegram-premium", faName: "تلگرام پرمیوم", prefix: "خرید", keyword: "خرید تلگرام پرمیوم",
    intro: "تلگرام پرمیوم سه، شش یا دوازده ماهه، به‌صورت هدیه روی آیدی خودت: بدون دادن شماره، کد ورود یا رمز. آپلود ۴ گیگ، تبدیل ویس به متن و بدون تبلیغ.",
    forWho: ["کاربرهای حرفه‌ای تلگرام", "ادمین کانال و گروه", "هدیه دادن به دوستان"] },
  spotify: { slug: "spotify-premium", faName: "اسپاتیفای پرمیوم", prefix: "خرید", keyword: "خرید اسپاتیفای پرمیوم",
    intro: "اسپاتیفای پرمیوم روی اکانت خودت، از یک ماه تا یک سال: بدون تبلیغ، دانلود آفلاین و کیفیت بالاتر. پلی‌لیست‌ها و سلیقه‌ات دست نمی‌خورد.",
    forWho: ["کسانی که موزیک زیاد گوش می‌دهند", "شنونده‌های پادکست", "ورزش و رانندگی با موزیک آفلاین"] },
  "apple-music": { slug: "apple-music", faName: "اپل موزیک", prefix: "خرید", keyword: "خرید اشتراک اپل موزیک",
    intro: "اشتراک Apple Music روی اپل آیدی خودت: بیش از ۱۰۰ میلیون آهنگ با کیفیت Lossless و Dolby Atmos، بدون تبلیغ و با دانلود آفلاین.",
    forWho: ["کاربرهای آیفون و مک", "عاشقان کیفیت صدا", "کسانی که کتابخانه موزیک اپل دارند"] },
  soundcloud: { slug: "soundcloud-go-plus", faName: "ساندکلاد پرمیوم", prefix: "خرید", keyword: "خرید ساندکلاد Go+",
    intro: "SoundCloud Go+ روی اکانت خودت: همه ریمیکس‌ها و موزیک‌های مستقل بدون تبلیغ، با دانلود آفلاین و کیفیت بالاتر.",
    forWho: ["طرفداران ریمیکس و موزیک مستقل", "دی‌جی‌ها و تهیه‌کننده‌ها", "شنونده‌های آفلاین"] },
  chatgpt: { slug: "chatgpt-plus", faName: "چت جی پی تی پلاس",
    intro: "اکانت آماده ChatGPT Plus با تحویل فوری و خودکار: جدیدترین مدل‌های OpenAI، تولید تصویر، حالت صوتی و Deep Research، با سقف استفاده بسیار بالاتر از نسخه رایگان.",
    forWho: ["نویسنده‌ها و تولیدکننده‌های محتوا", "دانشجوها و پژوهشگرها", "مدیرها و کارآفرین‌ها"] },
  gemini: { slug: "google-ai-pro", faName: "جمنای (Google AI Pro)",
    intro: "Google AI Pro دسترسی کامل به Gemini، به‌همراه ۲ ترابایت فضای Google One و هوش مصنوعی داخل Gmail، Docs و Sheets است.",
    forWho: ["کاربرهای سرویس‌های گوگل", "تیم‌ها و دانشجوها", "هر کسی که فضای ابری بیشتری لازم دارد"] },
  perplexity: { slug: "perplexity-pro", faName: "پرپلکسیتی پرو",
    intro: "Perplexity Pro موتور پاسخ هوشمند است: سؤال بپرس، جواب دقیق با منبع بگیر. با انتخاب بین مدل‌های برتر و تحلیل فایل.",
    forWho: ["پژوهشگرها و دانشجوها", "روزنامه‌نگارها", "هر کسی که جواب با منبع می‌خواهد"] },
  grok: { slug: "supergrok", faName: "سوپر گراک",
    intro: "SuperGrok دسترسی به پیشرفته‌ترین مدل‌های xAI با سقف استفاده بالاتر و تولید تصویر است.",
    forWho: ["کاربرهای حرفه‌ای هوش مصنوعی", "تولیدکننده‌های محتوا"] },
  cursor: { slug: "cursor-pro", faName: "کرسر پرو",
    intro: "Cursor Pro ادیتور کدی است که هوش مصنوعی در قلبش قرار دارد: تکمیل کد نامحدود، Agent برای انجام کار در کل پروژه و درخواست‌های سریع ماهانه.",
    forWho: ["توسعه‌دهنده‌ها", "تیم‌های نرم‌افزاری", "دانشجوهای برنامه‌نویسی"] },
  copilot: { slug: "github-copilot", faName: "گیت‌هاب کوپایلوت",
    intro: "GitHub Copilot دستیار کدنویسی داخل VS Code و JetBrains است؛ تکمیل خودکار کد و گفتگو درباره پروژه، کنار ادیتوری که به آن عادت داری.",
    forWho: ["توسعه‌دهنده‌ها", "تیم‌های نرم‌افزاری"] },
  adobe: { slug: "adobe-creative-cloud", faName: "ادوبی کریتیو کلاد",
    intro: "Creative Cloud همه اپ‌های Adobe را یک‌جا می‌دهد: Photoshop، Illustrator، Premiere و بیشتر، همراه اعتبار Firefly برای تولید با هوش مصنوعی.",
    forWho: ["طراح‌ها و عکاس‌ها", "تدوینگرها", "آژانس‌ها و استودیوها"] },
  canva: { slug: "canva-pro", faName: "کانوا پرو",
    intro: "Canva Pro همه قالب‌ها و المان‌های حرفه‌ای Canva را باز می‌کند؛ همراه Magic Studio و Brand Kit برای طراحی سریع و یکدست.",
    forWho: ["ادمین‌های شبکه‌های اجتماعی", "کسب‌وکارهای کوچک", "معلم‌ها و دانشجوها"] },
  capcut: { slug: "capcut-pro", faName: "کپ کات پرو",
    intro: "اکانت CapCut Pro شش‌ماهه یا یک‌ساله با تحویل فوری: همه افکت‌ها و قالب‌ها، خروجی 4K بدون واترمارک و ابزارهای هوش مصنوعی. ایمیل اکانت را به ایمیل خودت تغییر می‌دهی.",
    forWho: ["تولیدکننده‌های محتوای کوتاه", "ادمین‌های اینستاگرام", "تدوینگرها"] },
  notion: { slug: "notion-plus", faName: "نوشن",
    intro: "Notion Plus فضای نوشتن، برنامه‌ریزی و دانش تیم توست، همراه Notion AI برای خلاصه‌کردن، نوشتن و جست‌وجو.",
    forWho: ["تیم‌ها و استارتاپ‌ها", "مدیر پروژه‌ها", "دانشجوها"] },
  linkedin: { slug: "linkedin-premium", faName: "لینکدین پرمیوم",
    intro: "کد رسمی LinkedIn Premium Career روی اکانت خودت: پیام مستقیم به استخدام‌کننده‌ها و دیدن بازدیدکننده‌های پروفایل. فقط برای اکانت‌هایی که تا حالا Premium نداشته‌اند.",
    forWho: ["کارجوها و مهاجرت کاری", "فریلنسرها", "فروش و توسعه بازار"] },
  duolingo: { slug: "super-duolingo", faName: "سوپر دولینگو", prefix: "خرید", keyword: "خرید سوپر دولینگو",
    intro: "Super Duolingo یک‌ساله روی اکانت خودت، با لینک فعال‌سازی فوری و بدون کارت بانکی: بدون تبلیغ، قلب نامحدود و تمرین شخصی‌سازی‌شده.",
    forWho: ["زبان‌آموزها", "آماده‌شدن برای مهاجرت", "دانش‌آموزها و دانشجوها"] },
  "chatgpt-go": { slug: "chatgpt-go", faName: "چت جی پی تی گو",
    intro: "ChatGPT Go نسخه اقتصادی ChatGPT است: سقف پیام، تصویر و آپلود فایل خیلی بیشتر از نسخه رایگان، با کمتر از نصف قیمت Plus.",
    forWho: ["دانشجوها", "استفاده روزمره و سبک", "کسی که تازه شروع کرده"] },
  "chatgpt-pro": { slug: "chatgpt-pro", faName: "چت جی پی تی پرو",
    intro: "ChatGPT Pro قوی‌ترین نسخه ChatGPT است؛ برای پژوهش، کدنویسی و تحلیل سنگین، با استفاده تقریباً نامحدود و حالت Pro.",
    forWho: ["پژوهشگرها", "برنامه‌نویس‌های حرفه‌ای", "تیم‌های داده و تحلیل"] },
  "gemini-ultra": { slug: "google-ai-ultra", faName: "جمنای اولترا",
    intro: "Google AI Ultra بالاترین سطح هوش گوگل است: Gemini با Deep Think، ساخت ویدئو با Veo و ۳۰ ترابایت فضای ابری.",
    forWho: ["تولیدکننده‌های ویدئو", "پژوهشگرها", "تیم‌هایی که فضای ابری زیاد لازم دارند"] },
  // ----- Real catalogue (Insight Store) -----
  googleplay: { slug: "google-play-gift-card", faName: "گیفت کارت گوگل پلی", prefix: "خرید", keyword: "خرید گیفت کارت گوگل پلی",
    intro: "گیفت‌کارت گوگل‌پلی آمریکا با تحویل خودکار: کد را بعد از پرداخت می‌گیری و اکانت گوگل‌پلی‌ات را برای خرید اپ، بازی و اشتراک شارژ می‌کنی.",
    forWho: ["کاربرهای اندروید", "گیمرهای موبایل", "خرید اشتراک اپ‌ها"] },
  "google-ai-pro": { slug: "gemini-pro-6-month", faName: "جمنای پرو شش ماهه", keyword: "خرید جمنای پرو (Google AI Pro) شش ماهه",
    intro: "Google AI Pro شش‌ماهه روی اکانت گوگل خودت: Gemini Pro، Deep Research و ۲ ترابایت فضای Google One، با کد فعال‌سازی و بدون کارت بانکی.",
    forWho: ["دانشجوها و پژوهشگرها", "کاربرهای Gmail و Google Docs", "هر کسی که فضای ابری بیشتر می‌خواهد"] },
  "grok-cursor": { slug: "cursor", faName: "کرسر پرو", keyword: "خرید اکانت Cursor Pro",
    intro: "اکانت آماده Cursor پریمیوم برای یک ماه، به‌همراه Grok پریمیوم؛ کدنویسی با Agent و تکمیل کد هوشمند، و چت و تحقیق با Grok. ۲۸ روز گارانتی.",
    forWho: ["برنامه‌نویس‌ها", "کسانی که هم چت‌بات و هم ادیتور کد می‌خواهند", "فریلنسرها"] },
  gamma: { slug: "gamma-ai", faName: "گاما",
    intro: "Gamma با هوش مصنوعی در چند دقیقه ارائه، سند و صفحه وب حرفه‌ای می‌سازد. اکانت آماده Plus یا Pro یک‌ماهه با ۲۵ روز گارانتی.",
    forWho: ["دانشجوها و استادها", "مدیرها و فروش", "ارائه‌دهنده‌های جلسه و کنفرانس"] },
  grammarly: { slug: "grammarly", faName: "گرامرلی",
    intro: "Grammarly متن انگلیسی‌ات را از نظر گرامر، لحن و وضوح اصلاح و با هوش مصنوعی بازنویسی می‌کند. اکانت آماده نسخه آموزشی با امکانات هوش مصنوعی.",
    forWho: ["دانشجوها و مقاله‌نویس‌ها", "اپلای و مهاجرت", "ایمیل و مکاتبه کاری"] },
  "microsoft-365": { slug: "microsoft-365", faName: "مایکروسافت ۳۶۵",
    intro: "Microsoft 365 Family یک‌ساله: Word، Excel، PowerPoint، Outlook و ۱ ترابایت OneDrive. اکانت مدیر خانواده که تا ۵ نفر دیگر را هم می‌توانی اضافه کنی.",
    forWho: ["دانشجوها و کارمندها", "خانواده‌ها", "کسب‌وکارهای کوچک"] },
  figma: { slug: "figma-education", faName: "فیگما",
    intro: "Figma آموزشی یک‌ساله با امکانات Professional: پروژه نامحدود، Dev Mode و کتابخانه تیمی برای طراحی رابط کاربری.",
    forWho: ["طراح‌های UI و UX", "دانشجوهای طراحی", "تیم‌های محصول"] },
  "figma-pro": { slug: "figma-pro", faName: "فیگما پرو",
    intro: "اکانت آماده Figma Professional دو ساله با ۳۰۰۰ اعتبار هوش مصنوعی در ماه و Figma Make؛ ارزان‌تر از نسخه آموزشی، با یک ماه گارانتی.",
    forWho: ["طراح‌های UI و UX", "فریلنسرها", "تیم‌های کوچک محصول"] },
  "grammarly-pro": { slug: "grammarly-pro", faName: "گرامرلی پرو",
    intro: "Grammarly Pro یک‌ماهه با همه امکانات هوش مصنوعی: بازنویسی با یک کلیک، تنظیم لحن، تشخیص سرقت ادبی و متن هوش مصنوعی. اکانت آماده با گارانتی کامل.",
    forWho: ["دانشجوها و مقاله‌نویس‌ها", "اپلای و مهاجرت", "ایمیل و مکاتبه کاری"] },
  "microsoft-365-personal": { slug: "microsoft-365-personal", faName: "مایکروسافت ۳۶۵ پرسونال",
    intro: "اکانت Microsoft 365 Personal با Word، Excel، PowerPoint و ۱۰۰ گیگ OneDrive؛ یک ماه تضمینی و تا ۱۱ ماه هدیه، با قیمت بسیار پایین.",
    forWho: ["دانشجوها", "کارهای کوتاه‌مدت", "کسانی که آفیس ارزان می‌خواهند"] },
  "chatgpt-business": { slug: "chatgpt-business", faName: "چت جی پی تی بیزینس",
    intro: "ChatGPT Business (همان Team) یک‌ماهه روی ایمیل و اکانت خودت: سقف بالاتر از Plus و حریم خصوصی کاری؛ داده‌هایت برای آموزش مدل استفاده نمی‌شود.",
    forWho: ["کسب‌وکارها و تیم‌ها", "کسی که Plus برایش کم است", "کار با داده‌های محرمانه"] },
};

export const contentOf = (p: Product) => CONTENT[p.id];
export const productHref = (p: Product) => `/${CONTENT[p.id].slug}`;
