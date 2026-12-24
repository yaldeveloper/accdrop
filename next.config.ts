import type { NextConfig } from "next";

const prod = process.env.NODE_ENV === "production";
const csp = (frames: string) => [
  "default-src 'self'",
  // Next.js injects inline bootstrap scripts; dev mode also needs eval for fast refresh.
  `script-src 'self' 'unsafe-inline'${prod ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  `frame-ancestors ${frames}`,
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");
// The store is also the shop bot's Mini App (components/telegram.tsx): Telegram's web client shows it in an iframe. The phone
// and desktop apps open it in their own webview, which no header limits. The admin panel stays out of every frame.
const store = csp("'self' https://web.telegram.org");
const admin = csp("'none'");

const nextConfig: NextConfig = {
  // deploy/deploy.sh builds into the idle slot (NEXT_DIST_DIR=.next or .next-b) while the live site keeps serving the other one.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: store },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
      ],
    }, {
      // Font files carry their version in the name (app/fonts.css), so browsers may keep them for a year.
      source: "/fonts/:file*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }, {
      // Later rules win for the same header.
      source: "/admin/:path*",
      headers: [{ key: "Content-Security-Policy", value: admin }, { key: "X-Frame-Options", value: "DENY" }],
    }];
  },
};

export default nextConfig;
