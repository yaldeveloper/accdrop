// End-to-end check of the shop in a real browser, on a LOCAL database only. It registers test customers and places unpaid
// test orders; it never pays and never reaches a supplier (run it without any supplier key).
//   npm run build && npm start      then      ADMIN_PASSWORD=… node tests/journeys.mjs [base] [screenshot folder]
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, devices } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000", SHOTS = process.argv[3];
if (!/^http:\/\/(localhost|127\.0\.0\.1)/.test(BASE)) throw new Error("Local servers only: this creates accounts and orders.");
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const PHONE = { ...devices["iPhone 13"], defaultBrowserType: undefined, viewport: { width: 390, height: 844 }, locale: "fa-IR" }, DESK = { viewport: { width: 1440, height: 900 }, locale: "fa-IR" };
const PASS = "Test-pass-1234", ADMIN = { mobile: process.env.ADMIN_MOBILE ?? "09120000000", password: process.env.ADMIN_PASSWORD ?? "" };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
let seq = 0;
const mobile = () => `09${String(Date.now()).slice(-7)}${String(10 + seq++)}`;

const browser = await chromium.launch();
const results = [];
const only = process.env.ONLY;
async function journey(name, opts, run) {
  if (only && !name.includes(only)) return;
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/status of (4\d\d)|favicon/.test(m.text())) errors.push(m.text()); });
  // A full page is taken in a window as tall as the page, so the fixed bars stay at its edges.
  const shot = async (n, full = false) => {
    if (!SHOTS) return;
    const size = page.viewportSize();
    if (full) { await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); }); await page.setViewportSize({ ...size, height: await page.evaluate(() => document.documentElement.scrollHeight) }); }
    await page.waitForTimeout(350); await page.screenshot({ path: `${SHOTS}/${n}.png` });
    if (full) await page.setViewportSize(size);
  };
  try { await run(page, shot, ctx); assert.deepEqual(errors, [], "browser errors"); results.push([name, true]); console.log("✓", name); }
  catch (e) { results.push([name, false]); console.log("✗", name, "\n   ", String(e.message).split("\n").slice(0, 6).join("\n    ")); if (SHOTS) await page.screenshot({ path: `${SHOTS}/FAIL-${results.length}.png` }).catch(() => {}); }
  await ctx.close();
}
const events = (page) => page.evaluate(() => (window.dataLayer ?? []).map((e) => e.event));
const register = async (page, m, name = "کاربر آزمایشی") => {
  await page.locator(".seg button", { hasText: "ساخت حساب" }).click();
  await page.fill("#lg-m", m); await page.fill("#lg-n", name); await page.fill("#lg-p", PASS);
  await page.locator(".login button.btn-block").click();
};
const digits = (s) => Number(s.replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/\D/g, ""));
const admin = async () => {
  const ctx = await browser.newContext(), r = await ctx.request.post(`${BASE}/api/auth/login`, { data: ADMIN });
  assert.ok(r.ok(), "admin sign-in (set ADMIN_PASSWORD)");
  return ctx;
};
/** The visible order button: the bar on a phone, the button in the page on a desktop. */
const order = (page) => page.locator(".co-btn:visible, .co-bar2 .btn:visible").first().click();
/** A ready-made account, so checkout needs no activation details. */
const READY = "/capcut-pro";

await Promise.all([
  journey("home: categories come first on a phone, and a product is one tap away", PHONE, async (page, shot) => {
    await page.goto(BASE);
    const nav = await page.locator(".bnav").boundingBox();
    for (const what of [".hw-i", ".hw-n", "#cat-h"]) { const b = await page.locator(what).boundingBox(); assert.ok(b.y + b.height <= nav.y, `${what} ends at ${b.y + b.height}, navigation at ${nav.y}`); }
    const y = async (what) => (await page.locator(what).first().boundingBox()).y;
    assert.ok((await y(".cats")) < (await y(".pg")), "categories before products");
    assert.equal(await page.locator('main a[href*="vpn"]').count(), 0, "no VPN on the home page");
    await shot("home-m");
    await page.locator(".pc").first().click(); await page.waitForURL(/chatgpt|gemini|\/[a-z]/);
    await page.locator(".cf").waitFor();
  }),
  journey("home hero: a category shows its products, and choosing one changes the price, the wall and the link", PHONE, async (page) => {
    await page.goto(BASE);
    const tab = page.locator(".hw-n button"), item = page.locator(".hw-i button"), buy = page.locator(".hw-t .btn");
    await page.locator(".ic-pause").waitFor(); // it runs by itself until someone chooses
    await tab.nth(1).click(); await page.locator(".ic-play").waitFor(); await page.locator(".hw h2").waitFor();
    const count = await tab.count(); assert.ok(count > 3, `${count} tabs`);
    let tried = 0;
    for (let i = 1; i < count; i++) {
      await tab.nth(i).click(); await page.locator(`.hw-n button:nth-child(${i + 1}).on`).waitFor();
      if ((await item.count()) < 2) continue;
      const first = await buy.getAttribute("href");
      await item.nth(1).click(); await page.locator('.hw-i button:nth-child(2)[aria-pressed="true"]').waitFor();
      assert.notEqual(await buy.getAttribute("href"), first); tried++;
    }
    assert.ok(tried > 0, "a category with several products");
    await tab.nth(1).click(); await item.last().click();
    const price = digits(await item.last().locator(".price b").innerText());
    // The wall really draws: some of its pixels are filled once the logo is built.
    await page.waitForFunction(() => { const c = document.querySelector(".hw canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 400) n += d[i] > 0; return n > 200; });
    await buy.click(); await page.locator(".cf").waitFor();
    assert.equal(digits(await page.locator(".cf-buy .price b").first().innerText()), price, "the hero's price is the product page's price");
  }),
  journey("home hero: a swipe changes the category", PHONE, async (page) => {
    await page.goto(BASE); await page.locator(".ic-pause").waitFor();
    await page.evaluate(() => { const el = document.querySelector(".hw-s"); const e = (type, x) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: "touch", clientX: x, clientY: 300 })); e("pointerdown", 100); e("pointerup", 260); });
    await page.locator(".hw-n button:nth-child(2).on").waitFor(); await page.locator(".ic-play").waitFor();
  }),
  journey("home hero: stays still for visitors who asked for less motion", { ...PHONE, reducedMotion: "reduce" }, async (page) => {
    await page.goto(BASE); await page.waitForTimeout(800);
    assert.equal(await page.locator(".ic-pause").count(), 0); assert.equal(await page.locator(".hw i[aria-hidden]").count(), 0);
  }),
  journey("home: the gift card amount changes the price", PHONE, async (page) => {
    await page.goto(BASE);
    const gp = page.locator(".gp"), price = gp.locator(".gp-b .price"), was = digits(await price.innerText());
    await gp.locator(".rng button").last().click();
    const now = digits(await price.innerText()); assert.ok(now > was, `${was} → ${now}`);
    await gp.locator(".btn").click(); await page.locator(".cf").waitFor();
    assert.equal(digits(await page.locator(".cf-buy .price").first().innerText()), now);
  }),
  journey("home: logos of services in stock fall into the letter, can be added and dragged, and rest when still", DESK, async (page) => {
    await page.goto(BASE);
    const bd = page.locator(".bd"), cv = bd.locator("canvas");
    await bd.scrollIntoViewIfNeeded(); await page.evaluate(() => { const b = document.querySelector(".bd").getBoundingClientRect(); scrollBy(0, b.top - 80); });
    const still = async () => { for (let a = await cv.screenshot(), i = 0; i < 60; i++) { await page.waitForTimeout(400); const b = await cv.screenshot(); if (a.equals(b)) return b; a = b; } throw new Error("the pile never rests"); };
    await page.waitForTimeout(6500);
    const first = await still(), box = await cv.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.3); const second = await still(); assert.ok(!first.equals(second), "a click drops one more");
    const at = [box.x + box.width - 60, box.y + box.height - 40]; await page.mouse.move(...at); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2, box.y + 200, { steps: 8 }); await page.mouse.up();
    assert.ok(!second.equals(await still()), "dragging moves the pile");
  }),
  journey("footer: its links work and it opens the support chat", DESK, async (page) => {
    await page.goto(`${BASE}/faq`);
    const n = await page.locator(".ft-cats a").count(); assert.ok(n > 3);
    await page.locator(".ft-chat").click(); await page.locator(".chat").first().waitFor(); await page.keyboard.press("Escape");
    await page.locator(".ft-cats a").first().click(); await page.waitForURL(/services\/[a-z]+/);
  }),
  journey("search: Persian, English and mistyped names find the product", PHONE, async (page, shot) => {
    await page.goto(BASE);
    await page.locator(".bnav button", { hasText: "جستجو" }).click();
    const box = page.locator("dialog[open] input");
    for (const [q, want] of [["چت جی پی تی", "ChatGPT"], ["spotify", "Spotify"], ["chatgtp", "ChatGPT"], ["اسپاتیفای", "Spotify"], ["آفیس ۳۶۵", "Microsoft"], ["گیفت کارت گوگل پلی", "Google Play"], ["لینکدین پرمیوم", "LinkedIn"]]) {
      await box.fill(q); await page.locator(".sr-list a", { hasText: want }).first().waitFor();
    }
    await shot("search-m");
    await box.fill("zzzzqqq"); await page.locator(".sr-none").waitFor();
    // The search is counted once the visitor stops typing for a moment.
    await page.waitForFunction(() => (window.dataLayer ?? []).some((e) => e.event === "search"));
    await page.keyboard.press("Escape"); await page.locator("dialog[open]").waitFor({ state: "detached" }).catch(() => {});
    assert.equal(await page.locator("dialog[open]").count(), 0);
  }),
  journey("menu: a category shows its products, arrows move between categories, Escape returns focus", DESK, async (page) => {
    await page.goto(BASE);
    const btn = page.locator(".hd-cat>button"), tabs = page.locator(".mm [role=tab]"), names = () => page.locator(".mm-t b").allTextContents();
    await btn.click(); const first = await names(); assert.ok(first.length > 0);
    await tabs.nth(1).hover(); await page.waitForFunction(() => document.querySelectorAll(".mm [role=tab]")[1].getAttribute("aria-selected") === "true"); assert.notDeepEqual(await names(), first);
    await tabs.nth(1).focus(); await page.keyboard.press("ArrowDown"); assert.equal(await tabs.nth(2).getAttribute("aria-selected"), "true");
    await page.keyboard.press("Escape"); assert.ok(await btn.evaluate((e) => e === document.activeElement), "focus returns to the button"); assert.equal(await page.locator(".mm-g").count(), 0);
    await btn.click(); const price = digits(await page.locator(".mm-p .price b").first().innerText()); await page.locator(".mm-p").first().click(); await page.locator(".cf").waitFor();
    assert.equal(digits(await page.locator(".cf-buy .price b").first().innerText()), price, "the menu's price is the product page's price"); assert.equal(await page.locator(".mm-g").count(), 0, "the menu closes");
  }),
  journey("menu on a phone: opens from the bottom bar, and a version or duration opens at its own price", PHONE, async (page) => {
    await page.goto(BASE); await page.locator(".bnav button", { hasText: "سرویس" }).click();
    const d = page.locator("dialog.dlg-menu[open]"); await d.waitFor(); await d.locator("[role=tab]").nth(1).click(); await d.locator(".mm-p").first().waitFor();
    const v = d.locator(".mm-o a").last(), tabs = await d.locator("[role=tab]").all();
    for (const t of tabs) { await t.click(); if (await v.count()) break; }
    const price = digits(await v.locator(".num").innerText());
    await v.click(); await page.locator(".cf").waitFor(); await d.waitFor({ state: "hidden" });
    assert.equal(digits(await page.locator(".cf-buy .price b").first().innerText()), price);
  }),
  journey("services: category, filter and sort live in the address and survive a reload and Back", DESK, async (page, shot) => {
    await page.goto(`${BASE}/services`);
    const all = await page.locator(".pc").count();
    await page.goto(`${BASE}/services?c=soft`); await page.locator(".pc").first().waitFor();
    const soft = await page.locator(".pc").count();
    assert.ok(soft > 0 && soft < all);
    await page.locator(".pc").first().click(); await page.locator(".cf").waitFor(); await page.goBack();
    await page.waitForURL(/services\/soft/); await page.locator(".pc").first().waitFor();
    assert.equal(await page.locator(".pc").count(), soft);
    await shot("services-d");
  }),
  journey("product: versions, delivery and price change together and never preselect a dearer plan", PHONE, async (page, shot) => {
    await page.goto(`${BASE}/chatgpt-go-ready-account`);
    assert.doesNotMatch(await page.locator(".pdp-h").innerText(), /اکانت آماده چت|ChatGPT Go/);
    await page.goto(`${BASE}/chatgpt-plus`);
    const prices = (await page.locator(".cf-o .optn:not(.off) .pr").allTextContents()).map(digits);
    assert.equal(digits(await page.locator(".cf-buy .price b").textContent()), Math.min(...prices));
    await shot("product-m");
    await page.locator(".cf-v .optn", { hasText: "Go" }).click(); await page.waitForURL(/go/i);
    await page.waitForFunction(() => document.querySelector("#s-how")?.textContent?.includes("گو"));
    // The heading names every version, whichever one is chosen, so nobody thinks only that one is sold.
    for (const v of ["Go", "Plus", "Business"]) assert.ok((await page.locator(".pdp-h h1").innerText()).includes(v), v);
    assert.ok((await events(page)).includes("select_plan"));
    await page.locator(".buybar2 .btn").click().catch(() => page.locator(".cf-buy .btn-main").click());
    await page.waitForURL(/checkout/);
  }),
  journey("product: every page lists each option with its price, says how to buy it and answers buying questions", PHONE, async (page) => {
    const xml = await (await fetch(`${BASE}/sitemap.xml`)).text();
    await page.goto(BASE + "/services");
    const paths = [...new Set(await page.locator("main a[href]").evaluateAll((l) => l.map((x) => x.getAttribute("href").split("?")[0])))].filter((h) => /^\/[a-z0-9-]+$/.test(h) && xml.includes(`${h}<`));
    let seen = 0;
    for (const h of paths) {
      const r = await page.goto(BASE + h, { waitUntil: "domcontentloaded" });
      if (!(await page.locator(".pdp").count())) continue;
      seen++; assert.equal(r.status(), 200, h);
      for (const id of ["s-price", "s-how", "s-war", "s-faq"]) assert.equal(await page.locator(`#${id}`).count(), 1, `${h} #${id}`);
      assert.match(await page.locator("h1").innerText(), /خرید/, h);
      assert.ok((await page.locator(".pl li").count()) > 0, h);
    }
    assert.ok(seen > 8, `${seen} product pages`);
    // A price in the list opens the panel on that option.
    await page.goto(`${BASE}/spotify-premium`);
    const row = page.locator(".pl li").nth(1), price = digits(await row.locator(".num").innerText());
    await row.locator("a").click(); await page.waitForURL(/plan=/);
    await page.waitForFunction((v) => Number(document.querySelector(".cf-buy .price b").textContent.replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/\D/g, "")) === v, price);
  }),
  journey("cart: add, change duration, remove, empty state", DESK, async (page, shot) => {
    await page.goto(BASE + READY);
    await page.locator(".cf-buy .btn-line").click();
    const d = page.locator("dialog[open]"); await d.locator(".cl li").waitFor(); await shot("cart-d");
    await d.locator("select").selectOption({ index: 1 }).catch(() => {});
    await page.reload(); await page.locator(".hd-cart").click(); await d.locator(".cl li").waitFor();
    await d.locator(".cl .icon-btn").click(); await d.getByText("سبد خرید خالی است").waitFor();
    assert.ok((await events(page)).includes("remove_from_cart"));
  }),
  journey("checkout: activation email is validated beside the field and a typo is caught", PHONE, async (page, shot) => {
    await page.goto(`${BASE}/canva`).catch(() => {}); if (!(await page.locator(".cf").count())) await page.goto(`${BASE}/canva-pro`);
    await page.locator(".cf-buy .btn-main").click(); await page.waitForURL(/checkout/); await page.locator(".co2").waitFor();
    await order(page); await page.locator(".err", { hasText: "ایمیل" }).waitFor();
    const f = page.locator("input[id^=co-main]"); assert.equal(await f.getAttribute("aria-invalid"), "true");
    await f.fill("ali@gmial.com"); await page.locator(".co-fix button").first().click(); assert.equal(await f.inputValue(), "ali@gmail.com");
    await order(page); await page.locator("#co-agree-e").waitFor(); await shot("checkout-m", true);
    await page.reload(); await page.locator(".co2").waitFor(); assert.equal(await f.inputValue(), "ali@gmail.com", "form is kept after a reload");
  }),
  journey("checkout: an account password is masked, kept as typed and never stored in the browser", PHONE, async (page, _s, ctx) => {
    await page.goto(`${BASE}/spotify-premium`); if (!(await page.locator(".cf").count())) await page.goto(`${BASE}/spotify`);
    await page.locator(".cf-buy .btn-main").click(); await page.waitForURL(/checkout/);
    await page.locator("input[id^=co-main]").fill("Me@Gmail.com"); const pw = page.locator("input[id^=co-pass]");
    await pw.fill("SeCret Pass9"); assert.equal(await pw.getAttribute("type"), "password");
    assert.ok(!(await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }))).includes("SeCret"));
    await page.check("#co-agree"); await register(page, mobile());
    await order(page).catch(() => {}); await page.waitForURL(/\/pay$/);
    const code = page.url().match(/AD-\d+/)[0];
    const o = (await (await ctx.request.get(`${BASE}/api/orders/${code}`)).json()).order;
    assert.equal(o.lines[0].email, "Me@Gmail.com SeCret Pass9");
    await page.goto(`${BASE}/orders/${code}`); await page.locator(".od").waitFor(); assert.ok(!(await page.content()).includes("SeCret"));
    const me = (await (await ctx.request.get(`${BASE}/api/auth/me`)).json()).user; assert.equal(me.email, "");
  }),
  journey("checkout: a changed price stops the order until the new price is confirmed; a wrong code is explained", DESK, async (page, shot) => {
    await page.goto(BASE + READY); await page.locator(".cf-buy .btn-main").click(); await page.waitForURL(/checkout/); await page.locator(".co2").waitFor();
    await page.locator(".co-code summary").click(); await page.fill("#co-code", "NOPE"); await page.locator(".co-code .btn").click(); await page.locator("#co-code-e").waitFor();
    let sent = 0, placed = 0;
    await page.route("**/api/orders", async (r) => {
      if (r.request().method() !== "POST") return r.continue();
      const b = r.request().postDataJSON(); sent++;
      if (sent === 1) return r.fulfill({ status: 409, json: { error: "price_changed", prices: [b.expect + 50_000], rate: 0 } });
      placed = b.expect; return r.fulfill({ status: 400, json: { error: "server_error" } });
    });
    await page.check("#co-agree"); await register(page, mobile()); await page.locator(".co-me").waitFor();
    const was = digits(await page.locator(".co-sum .sum b").textContent());
    await order(page); await page.locator("#co-moved").waitFor(); await shot("price-changed-d");
    assert.equal(digits(await page.locator(".co-sum .sum b").textContent()), was + 50_000);
    await order(page); await page.locator(".co-end .note.bad").waitFor(); assert.equal(placed, was + 50_000);
  }),
  journey("sign-in: errors beside the fields, and ?next= can't leave the site", PHONE, async (page, shot) => {
    await page.goto(`${BASE}/login?next=https://example.com/x`);
    await page.locator(".login button.btn-block").click(); await page.locator("#lg-m-e").waitFor(); await shot("login-m");
    await register(page, mobile()); await page.waitForURL(`${BASE}/account`);
    assert.ok((await events(page)).includes("login_completed"));
    await page.locator(".empty-st").first().waitFor();
    for (const p of ["subscriptions", "orders", "payments", "tickets", "profile", "reseller"]) { await page.goto(`${BASE}/account/${p}`); await page.locator("h1").first().waitFor(); }
    await page.goto(`${BASE}/orders/AD-000000`); await page.getByText("سفارش پیدا نشد").waitFor();
  }),
  journey("whole order: buy, pay by card, receipt, refused receipt, delivery, secret, renewal, ticket", PHONE, async (page, shot, ctx) => {
    await page.goto(BASE + READY); await page.locator(".cf-buy .btn-main").click(); await page.waitForURL(/checkout/); await page.locator(".co2").waitFor();
    await page.check("#co-agree"); await order(page); await register(page, mobile(), "سارا آزمایشی");
    await page.waitForURL(/\/pay$/); await page.locator(".gw-box .gw-timer").waitFor(); await shot("pay-m", true);
    const code = page.url().match(/AD-\d+/)[0], api = `${BASE}/api/admin/orders/${code}`;
    await page.locator(".rcpt button.btn-main").click(); await page.locator(".rcpt .note.bad").waitFor();
    await page.setInputFiles("input[type=file]", { name: "a.pdf", mimeType: "application/pdf", buffer: Buffer.from("x") }); await page.getByText("فقط فایل تصویر").waitFor();
    await page.setInputFiles("input[type=file]", { name: "r.png", mimeType: "image/png", buffer: PNG }); await page.locator(".rcpt-p img").waitFor();
    await page.locator(".rcpt button.btn-main").click(); await page.locator(".gw-wait").waitFor(); await shot("pay-wait-m", true);
    await page.goto(`${BASE}/orders/${code}`); await page.locator(".od-h .bdg", { hasText: "در انتظار تأیید پرداخت" }).waitFor(); await shot("order-review-m", true);
    const adm = await admin();
    assert.ok((await adm.request.patch(api, { data: { transfer: { ok: false, reason: "مبلغ واریز کمتر است" } } })).ok());
    await page.reload(); await page.locator(".od-h .bdg", { hasText: "نیازمند بررسی" }).waitFor(); await page.locator(".od-pay .btn").click(); await page.waitForURL(/\/pay$/);
    await page.fill("#pay-ref", "۱۲۳۴۵۶"); await page.locator(".rcpt button.btn-main").click(); await page.locator(".gw-wait").waitFor();
    await page.goto(`${BASE}/orders/${code}`);
    await page.locator(".od-h .bdg", { hasText: "در انتظار تأیید پرداخت" }).waitFor(); // else the approval may already be in this page's first load
    assert.ok((await adm.request.patch(api, { data: { transfer: { ok: true } } })).ok());
    await page.reload(); await page.locator(".od-h .bdg", { hasText: "در حال آماده‌سازی" }).waitFor(); await page.waitForFunction(() => window.dataLayer?.some((e) => e.event === "purchase"));
    const o = (await (await adm.request.get(api)).json()).order;
    assert.ok((await adm.request.patch(api, { data: { secrets: { [o.lines[0].lineId]: "user@test.dev\nPass-123" }, status: "active" } })).ok());
    await page.reload(); await page.locator(".od-h .bdg", { hasText: "تحویل شده" }).waitFor();
    assert.ok(!(await page.content()).includes("Pass-123"), "delivered login is hidden at first"); await shot("order-delivered-m", true);
    await page.locator(".sec-t .btn").click(); await page.getByText("Pass-123").waitFor();
    assert.equal((await events(page)).filter((e) => e === "purchase").length, 0, "purchase is counted once");
    await page.goto(`${BASE}/orders/${code}/invoice`); await page.locator(".iv-paper").waitFor();
    await page.goto(`${BASE}/account`); await page.locator(".sub").waitFor(); await shot("account-m", true);
    await page.setViewportSize({ width: 1440, height: 900 }); await shot("account-d"); await page.goto(`${BASE}/orders/${code}`); await page.locator(".od").waitFor(); await shot("order-delivered-d"); await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/account/subscriptions`); await page.locator(".sub footer a", { hasText: "تمدید" }).click(); await page.locator(".cf").waitFor(); await page.waitForTimeout(300);
    assert.ok((await events(page)).includes("renewal_started"));
    await page.goto(`${BASE}/account/payments`); await page.locator(".pays li").waitFor();
    await page.goto(`${BASE}/account/tickets/new?topic=order&order=${code}`); assert.equal(await page.locator("#tk-o").inputValue(), code);
    await page.locator("form.frm .btn").click(); await page.locator("#tk-bh.err").waitFor(); await page.fill("#tk-b", "سلام، یک پرسش درباره این سفارش دارم."); await page.locator("form.frm .btn").click(); await page.locator(".tk-msg").waitFor(); await shot("ticket-m");
    await adm.close();
  }),
  journey("order: cancel before delivery, and a double submit opens the same order", DESK, async (page, shot, ctx) => {
    await page.goto(BASE + READY); await page.locator(".cf-buy .btn-main").click(); await page.waitForURL(/checkout/); await page.locator(".co2").waitFor(); await shot("checkout-d", true);
    await page.check("#co-agree"); await register(page, mobile()); await page.locator(".co-me").waitFor();
    const req = page.waitForRequest((r) => r.url().endsWith("/api/orders") && r.method() === "POST"); await order(page); const body = (await req).postDataJSON();
    await page.waitForURL(/\/pay$/); const code = page.url().match(/AD-\d+/)[0]; await page.locator(".gw-box").waitFor(); await shot("pay-d");
    assert.equal((await (await ctx.request.post(`${BASE}/api/orders`, { data: body })).json()).code, code);
    await page.fill("#pay-ref", "99887766"); await page.locator(".rcpt button.btn-main").click(); await page.locator(".gw-wait").waitFor(); await page.goto(`${BASE}/orders/${code}`);
    await page.locator(".od-cancel").click(); await page.locator(".od-cx .btn-dark").click(); await page.locator(".od-h .bdg", { hasText: "نیازمند بررسی" }).waitFor();
  }),
  journey("crypto is not offered while it isn't configured, and unknown pages offer a way on", PHONE, async (page) => {
    await page.goto(BASE + READY); await page.locator(".cf-buy .btn-main").click(); await page.waitForURL(/checkout/); await page.locator(".co-pay .optn").first().waitFor();
    assert.equal(await page.getByText("ارز دیجیتال").count(), 0);
    assert.equal((await page.goto(`${BASE}/no-such-page`)).status(), 404); await page.getByText("این صفحه پیدا نشد").waitFor();
  }),
  journey("keyboard: skip link, search with /, menu and dialogs return focus", DESK, async (page) => {
    await page.goto(BASE); await page.keyboard.press("Tab"); assert.match(await page.evaluate(() => document.activeElement.className), /skip/);
    await page.keyboard.press("/"); await page.locator("dialog[open] input").waitFor(); await page.keyboard.press("Escape");
    await page.locator("dialog[open]").waitFor({ state: "detached" }); await page.waitForTimeout(100); // closing hands the focus back
    const cart = page.locator(".hd-cart"); await cart.focus(); await page.keyboard.press("Enter"); await page.locator("dialog[open]").waitFor(); await page.keyboard.press("Escape");
    await page.waitForTimeout(100); assert.ok(await cart.evaluate((e) => e === document.activeElement), "focus returns to the cart button");
  }),
  journey("supplier costs, ids and links never reach the browser", DESK, async (page) => {
    // Page data is JSON inside a script (escaped quotes), scripts are minified code (no quotes): this matches both.
    const PRIVATE = /\bcost\\?"?\s*:\s*[\d.]|\\?"c\\?":[\d.]|\bsrc\\?"?:\s*\\?"(kp|irm|lf)\b|\b(kp|irm|qd|cb|cr|ix|usdt|links)\\?"?:\s*\{\s*\\?"?\d/;
    const files = new Set();
    page.on("response", (r) => { if (/\.js(\?|$)/.test(r.url()) && r.url().startsWith(BASE)) files.add(r.url()); });
    for (const path of ["/", "/services", "/chatgpt-plus", "/checkout", "/login", "/reseller", "/blog"]) {
      const html = await (await page.goto(BASE + path)).text();
      assert.equal(html.match(PRIVATE)?.[0], undefined, `supplier data in the page ${path}`);
    }
    assert.ok(files.size > 5);
    for (const url of files) assert.equal((await (await page.request.get(url)).text()).match(PRIVATE)?.[0], undefined, `supplier data in ${url}`);
  }),
  journey("admin panel still opens on every page", DESK, async (page, shot, ctx) => {
    await ctx.request.post(`${BASE}/api/auth/login`, { data: ADMIN });
    for (const p of ["", "/orders", "/products", "/supplier", "/chat", "/reviews", "/blog", "/tickets", "/codes", "/resellers", "/users", "/discounts", "/traffic"]) {
      await page.goto(`${BASE}/admin${p}`); await page.locator(".dash-main h1").first().waitFor(); await shot(`admin${p.replace("/", "-")}`);
    }
  }),
]);
await browser.close();
const bad = results.filter(([, ok]) => !ok).length;
console.log(`\n${results.length - bad} of ${results.length} journeys passed`);
process.exit(bad ? 1 : 0);
