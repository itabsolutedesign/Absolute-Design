import type { MetadataRoute } from "next";
import { siteBaseUrl } from "@/lib/site/base-url";

// /robots.txt: ให้ Google เก็บทุกหน้าเว็บ ยกเว้นหลังบ้าน ระบบควบคุมบริษัท และ API แล้วชี้ไปที่ sitemap
// (robots.txt ไม่ใช่การป้องกัน — ทุก path ในนี้ต้องล็อกอินอยู่แล้ว แค่ไม่ให้ search engine เก็บ)
const PRIVATE = ["/ab-admin", "/admin-login", "/control-company", "/api/"];
const BOTS = [
  "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-Web", "anthropic-ai", "Google-Extended", "CCBot",
  "PerplexityBot", "Bytespider", "Amazonbot", "Applebot-Extended", "meta-externalagent", "AhrefsBot", "SemrushBot", "MJ12bot", "DotBot",
];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = await siteBaseUrl();
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      // บอตเก็บข้อมูลไปเทรน AI / SEO scraper: ห้ามส่วนหลังบ้านเหมือนกัน (ระบุชื่อเพราะบางตัวอ่านเฉพาะกฎที่ระบุชื่อตัวเอง)
      ...BOTS.map((userAgent) => ({ userAgent, disallow: PRIVATE })),
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
