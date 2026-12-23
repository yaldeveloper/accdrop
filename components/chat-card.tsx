"use client";

import { Icon } from "./brand";
import { openChat } from "./chat";

export function ChatCard() {
  return <button type="button" onClick={openChat}><Icon id="chat" /><b>گفتگوی آنلاین</b><span>برای راهنمایی پیش از خرید؛ نیازی به ورود به حساب نیست.</span></button>;
}
