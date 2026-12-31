import Link from "next/link";
import { SITE } from "@/lib/site";
import { Icon } from "./brand";
import { ProofStrip } from "./proof";
import { ProductLogo } from "./ui";

/** The home page's trust section: what happens after you pay, shown on a sample delivery page, with the real steps, hours and guarantee. */
export function AfterPay({ sample }: { sample?: { id: string; name: string } }) {
  return (
    <section className="sec ap" aria-labelledby="ap-h">
      <div className="ap-i">
        <span className="ap-k">بعد از پرداخت</span>
        <h2 id="ap-h">پول را که دادید، دقیقاً چه می‌شود؟</h2>
        <ol className="ap-s">
          <li><b>کارت به کارت می‌کنید</b><p>با هر کارت بانکی مبلغ دقیق را واریز و شماره پیگیری را ثبت می‌کنید.</p></li>
          <li><b>رسید را تأیید می‌کنیم</b><p>هر روز از ۹ صبح تا ۱۲ شب، معمولاً در کمتر از یک ساعت.</p></li>
          <li><b>در صفحه سفارش تحویل می‌گیرید</b><p>کد، لینک یا اطلاعات ورود، همراه راهنمای فعال‌سازی، مثل این نمونه.</p></li>
          <li><b>کار نکرد؟ پولتان برمی‌گردد</b><p>عوضش می‌کنیم یا کل مبلغ را پس می‌دهیم. قبل از تحویل هم می‌توانید لغو کنید.</p></li>
        </ol>
        <div className="ap-cta">
          <a className="btn btn-main" href={SITE.support} target="_blank" rel="noopener">قبل از خرید در تلگرام بپرسید<Icon id="chat" /></a>
          <Link className="link" href="/guarantee">شرایط گارانتی</Link>
        </div>
        <ProofStrip tone="dark" />
      </div>
      <figure className="ap-d" aria-label="نمونه صفحه تحویل با اطلاعات ساختگی">
        <figcaption>نمونه صفحه تحویل · اطلاعات ساختگی</figcaption>
        <div className="ap-ok"><Icon id="check" />سفارش تحویل شد</div>
        <div className="ap-p">{sample && <ProductLogo id={sample.id} size={44} />}<div><b className="en">{sample?.name ?? "ChatGPT Plus"}</b><small>یک ماهه، اکانت آماده</small></div></div>
        <dl><div><dt>پایان اشتراک</dt><dd>۱۰ بهمن ۱۴۰۵</dd></div><div><dt>گارانتی</dt><dd>تا پایان اشتراک</dd></div></dl>
        <div className="ap-c">
          <span><Icon id="lock" />اطلاعات ورود</span>
          <code className="en">••••••••@gmail.com</code>
          <code className="en">••••••••••</code>
          <span className="ap-b"><Icon id="copy" />کپی اطلاعات</span>
        </div>
        <p className="ap-h2">راهنما: وارد شوید، رمز را عوض کنید و ورود دومرحله‌ای را روشن کنید.</p>
      </figure>
    </section>
  );
}

