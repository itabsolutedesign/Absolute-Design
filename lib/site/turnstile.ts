// Cloudflare Turnstile (CAPTCHA แบบไม่ต้องกดรูป) สำหรับฟอร์มติดต่อ — แนะนำให้เปิดใช้บน production
// เปิดใช้: สร้าง widget ที่ https://dash.cloudflare.com → Turnstile แล้วตั้งค่าใน .env ของเซิร์ฟเวอร์
//   NEXT_PUBLIC_TURNSTILE_SITE_KEY=<site key>   (ฟอร์มแสดง widget — ต้อง build ใหม่หลังตั้งค่า เพราะฝังตอน build)
//   TURNSTILE_SECRET_KEY=<secret key>           (/api/contact ตรวจ token ทุกครั้ง)
// สถานะ (turnstileMode):
//   "on"         ตั้งครบทั้งคู่ → ตรวจ token ทุกครั้ง (success + hostname + action)
//   "off"        ไม่ได้ตั้งทั้งคู่ → ข้ามการตรวจ (ยังมี honeypot + rate limit ต่อ IP + เพดานรวมทั้งเว็บ)
//                บน production จะเตือนใน log ครั้งเดียว
//   "misconfig"  ตั้ง site key แต่ไม่มี secret → ปฏิเสธทุกคำขอ (fail closed) และ log error ครั้งเดียว
//                (เดิมข้ามการตรวจเงียบ ๆ ทั้งที่หน้าเว็บแสดง widget — ผู้ดูแลเข้าใจผิดว่าป้องกันอยู่)
//   ตั้งแค่ secret แต่ไม่มี site key → "on" แต่ฟอร์มไม่มี widget จึงส่งไม่ผ่าน (เห็นได้ทันทีตอนทดสอบ)

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
// ต้องตรงกับ action ที่ฟอร์มส่งให้ widget (components/site/ContactForm.tsx)
export const TURNSTILE_ACTION = "contact";
// หน้าเข้าสู่ระบบผู้ดูแล (components/admin/Login.tsx → /api/admin/login) — token ของฟอร์มหนึ่งใช้กับอีกฟอร์มไม่ได้
export const TURNSTILE_LOGIN_ACTION = "admin-login";

export type TurnstileMode = "on" | "off" | "misconfig";

let warned = false;
export function turnstileMode(): TurnstileMode {
  const site = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const secret = Boolean(process.env.TURNSTILE_SECRET_KEY);
  const mode: TurnstileMode = secret ? "on" : site ? "misconfig" : "off";
  if (!warned) {
    if (mode === "misconfig") {
      warned = true;
      console.error(
        "[turnstile] ตั้ง NEXT_PUBLIC_TURNSTILE_SITE_KEY แล้วแต่ไม่มี TURNSTILE_SECRET_KEY — ฟอร์มติดต่อจะปฏิเสธทุกคำขอจนกว่าจะตั้ง secret (หรือเอา site key ออกแล้ว build ใหม่)"
      );
    } else if (mode === "off" && process.env.NODE_ENV === "production") {
      warned = true;
      console.warn(
        "[turnstile] ฟอร์มติดต่อยังไม่ได้เปิด Cloudflare Turnstile — แนะนำตั้ง NEXT_PUBLIC_TURNSTILE_SITE_KEY และ TURNSTILE_SECRET_KEY เพื่อกันบอต"
      );
    }
  }
  return mode;
}

type VerifyResult = { success?: boolean; hostname?: string; action?: string; "error-codes"?: string[] };

// host ที่คาดหวัง (ไม่รวม port) — Turnstile คืน hostname ของหน้าที่แสดง widget
const bareHost = (h: string) => h.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");

// ตรวจ token กับ Cloudflare: ต้อง success, hostname ตรงกับ host ของคำขอ และ action ตรงกับที่ฟอร์มตั้ง
// ใช้เมื่อ turnstileMode() === "on" เท่านั้น (route ตัดสินกรณี off/misconfig เอง)
export async function verifyTurnstile(token: string, ip: string, host: string, action: string = TURNSTILE_ACTION): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return false; // ไม่ควรถูกเรียกในกรณีนี้ — fail closed
  if (!token || token.length > 2048) return false;
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set("remoteip", ip);
  try {
    const res = await fetch(VERIFY_URL, { method: "POST", body: form, signal: AbortSignal.timeout(8000), cache: "no-store" });
    const json = (await res.json().catch(() => null)) as VerifyResult | null;
    if (json?.success !== true) return false;
    // token ที่ออกให้เว็บอื่นที่ใช้ site key เดียวกัน / หน้าอื่น ใช้ที่นี่ไม่ได้
    // (หมายเหตุ: test secret ของ Cloudflare คืน hostname "example.com" → ใช้ทดสอบกับ route นี้ไม่ได้ ให้ใช้ key จริง)
    if (!host || bareHost(String(json.hostname ?? "")) !== bareHost(host)) return false;
    if (json.action !== action) return false;
    return true;
  } catch {
    return false; // ตรวจไม่ได้ = ไม่ผ่าน (fail closed)
  }
}
