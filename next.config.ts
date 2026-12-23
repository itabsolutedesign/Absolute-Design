import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

// ───────────── Security headers ─────────────
// หมายเหตุสำคัญ: header ที่ตั้งที่นี่ "ชนะ" header ชื่อเดียวกันที่ route handler ตั้งเอง (Next ไม่เขียนทับ header ที่มีอยู่แล้ว)
// จึงไม่ตั้ง CSP / X-Frame-Options ให้ /media/* และ /api/* — route พวกนั้นตั้ง CSP ที่เข้มกว่าเอง
// (เช่น app/media/[id], lib/site/data-image.ts, /api/admin/enquiries/files/[id]: "default-src 'none'; sandbox")
//
// CSP พื้นฐานที่ไม่ทำให้ Next.js พัง: Next ใส่ inline script (RSC payload / bootstrap) → ต้องมี 'unsafe-inline'
// (ถ้าจะใช้ nonce ต้องทำ CSP แบบ dynamic ใน proxy.ts ซึ่งทำให้ทุกหน้าเป็น dynamic — ไม่เหมาะกับ cacheComponents)
//
// ความเสี่ยงที่ยอมรับ (accepted risk — security review C-N6): script-src 'unsafe-inline'
// · เหตุผล: หน้าเว็บ prerender/แคชไว้ (cacheComponents + PPR) และ Next ฝัง inline <script> สำหรับ bootstrap / RSC payload
//   (self.__next_f.push(...)) โดยไม่มี nonce — CSP แบบ static ใน headers() จึงต้องยอม inline script ไม่งั้นหน้าเว็บไม่ hydrate
// · สิ่งที่ลดความเสี่ยงอยู่แล้ว: React escape ข้อความทุกจุด, ไม่มี dangerouslySetInnerHTML กับข้อมูลผู้ใช้,
//   ไม่มี 'unsafe-eval' บน production, object-src 'none', base-uri 'self', form-action 'self', frame-ancestors
// · ทางไปสู่ CSP แบบ nonce (เมื่อพร้อม):
//   1) สร้าง nonce ต่อคำขอใน proxy.ts แล้วตั้ง header Content-Security-Policy: script-src 'self' 'nonce-<n>' 'strict-dynamic'
//      (Next อ่าน nonce จาก header CSP ของคำขอและใส่ให้ script ของตัวเองอัตโนมัติ — ดู node_modules/next/dist/docs/
//      01-app/02-guides/content-security-policy.md)
//   2) หน้าที่ใช้ nonce ต้อง render แบบ dynamic ทุกคำขอ (เสียการ prerender/แคชหน้า) — ประเมินผลกระทบต่อความเร็วก่อน
//   3) หรือใช้ hash-based CSP (experimental.sri) สำหรับหน้า static ถ้า Next รองรับกับ cacheComponents ในเวอร์ชันที่ใช้
//   4) เอา 'unsafe-inline' ออกจาก script-src และตรวจ Turnstile / Google Maps ว่ายังทำงาน
// แหล่งภายนอกที่ใช้จริง: Google Fonts (layout หน้าเว็บ), Google Maps embed (หน้าติดต่อ/ตั้งค่าบริษัท),
// Cloudflare Turnstile (ฟอร์มติดต่อ ถ้าเปิดใช้), รูปสินค้า/ผลงานจากลิงก์ https ภายนอก
// ห้ามใส่ upgrade-insecure-requests: Puppeteer เปิดหน้า /control-company/print/* ผ่าน http://localhost (lib/control/pdf.ts)
// ซึ่ง 'self' ครอบคลุมอยู่แล้ว (origin เดียวกับหน้าที่เปิด)
function csp(frameAncestors: "'self'" | "'none'") {
  return [
    "default-src 'self'",
    // dev: React/Turbopack ใช้ eval เพื่อ debug และ websocket สำหรับ HMR
    `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://challenges.cloudflare.com`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob:",
    "frame-src https://www.google.com https://challenges.cloudflare.com",
    `connect-src 'self'${isProd ? "" : " ws: wss:"}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
  ].join("; ");
}

// ทุก path (รวม API และไฟล์): header ทั่วไปที่ไม่ขัดกับ route ใด
const COMMON = [
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

// หน้าเว็บไซต์ (ไม่รวม /api, /media และไฟล์ static ของ Next)
const PAGES = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: csp("'self'") },
];

// หลังบ้าน / หน้าเข้าสู่ระบบ / ระบบควบคุมบริษัท: ห้ามฝังใน iframe ทุกกรณี (กัน clickjacking)
// ห้ามบอต/search engine เก็บ (มีผลแม้หน้าถูกลิงก์จากที่อื่น — robots.txt อย่างเดียวกันได้แค่การ crawl ไม่กันการแสดงใน Google)
const NOINDEX = { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet, noimageindex" };

const LOCKED = [
  NOINDEX,
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: csp("'none'") },
];

const nextConfig: NextConfig = {
  // สร้าง PDF บน Vercel (lib/control/pdf.ts): ไม่ bundle Chromium/puppeteer และรวมไฟล์ Chromium (bin/*.br) เข้า function ที่สร้าง PDF
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core", "puppeteer"],
  outputFileTracingIncludes: {
    "/api/control-company/print-pdf": ["./node_modules/@sparticuz/chromium/bin/**/*", "./lib/control/fonts/**/*"],
  },
  poweredByHeader: false,
  // agentFeedback ใช้เฉพาะ `next dev` (สร้างคำแนะนำใน AGENTS.md ให้ AI agent) — ไม่เปิดใน production
  // รูปสินค้าหลายรูปใน /control-company/inventory ส่งผ่าน server action (สูงสุด 8 รูป × ~600KB) — ค่าเริ่มต้น 1MB ไม่พอ
  // nginx client_max_body_size 20m (scripts/Install_server.sh) ใหญ่กว่านี้อยู่แล้ว
  experimental: { ...(isProd ? {} : { agentFeedback: true }), serverActions: { bodySizeLimit: "6mb" } },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    // ลำดับสำคัญ: กฎที่อยู่หลังเขียนทับกฎก่อนหน้าเมื่อ header ชื่อเดียวกัน
    return [
      { source: "/:path*", headers: COMMON },
      { source: "/((?!api/|media/|_next/).*)", headers: PAGES },
      { source: "/ab-admin", headers: LOCKED },
      { source: "/ab-admin/:path*", headers: LOCKED },
      { source: "/admin-login", headers: LOCKED },
      { source: "/admin-login/:path*", headers: LOCKED },
      { source: "/control-company", headers: LOCKED },
      { source: "/control-company/:path*", headers: LOCKED },
      // API (รวม /api/admin, /api/control-company) — route ตั้ง CSP เอง จึงใส่เฉพาะ X-Robots-Tag
      { source: "/api/:path*", headers: [NOINDEX] },
    ];
  },
};

export default nextConfig;
