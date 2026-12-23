import type { Browser } from "puppeteer-core";
import { SESSION_COOKIE } from "@/lib/admin-auth";
import { UserFacingError, logInternal } from "@/lib/control/errors";

// สร้างไฟล์ PDF จากหน้าพิมพ์ของระบบควบคุมบริษัท (/control-company/print/...) ด้วย Chrome แบบ headless ฝั่งเซิร์ฟเวอร์
// เปิดหน้าเดียวกับที่ผู้ใช้สั่งพิมพ์ ด้วย session ของผู้ใช้คนนั้น → PDF หน้าตาเหมือนสั่ง "บันทึกเป็น PDF" จากเบราว์เซอร์
//
// Chrome ที่ใช้:
// - Vercel (env VERCEL): Chromium แบบ serverless จาก @sparticuz/chromium + puppeteer-core (ไม่ต้องติดตั้งอะไรเพิ่ม)
//   ไฟล์ Chromium ถูกรวมเข้า function ด้วย outputFileTracingIncludes ใน next.config.ts · memory/เวลา ตั้งใน vercel.json
// - เซิร์ฟเวอร์ของเราเอง / เครื่อง dev: Chrome ของ Puppeteer `npx puppeteer browsers install chrome`
//   (หรือชี้ไปที่ Chrome ที่ติดตั้งไว้แล้วด้วย env PUPPETEER_EXECUTABLE_PATH)
// ที่อยู่ที่ Chrome เปิดหน้าพิมพ์: env PDF_BASE_URL ถ้าตั้งไว้ · บน Vercel = origin ของคำขอ (https://www.absolutedesign.co.th)
// · ที่อื่น = http://127.0.0.1:$PORT (Next ฟังเฉพาะ 127.0.0.1 ตาม ecosystem.config.js)
//
// ความปลอดภัย:
// - ทุกคำขอใช้ browser context แยก (incognito) → cookie session ของผู้ใช้แต่ละคนไม่ปนกัน และถูกทิ้งเมื่อเสร็จ
// - อนุญาตให้หน้าโหลดได้เฉพาะ origin ภายใน (และ data:/blob:) — คำขอออกไปที่อื่นถูก abort
// - จำกัดจำนวนเรนเดอร์พร้อมกัน + คิว และจำกัดจำนวนครั้งต่อผู้ใช้ (กัน CPU/RAM เต็ม)

const MAX_CONCURRENT = 2;
const MAX_QUEUE = 10;
const RATE_LIMIT = 20; // ครั้ง
const RATE_WINDOW_MS = 10 * 60_000; // ต่อ 10 นาที ต่อผู้ใช้

const g = globalThis as unknown as {
  __ccPdfBrowser?: Promise<Browser>;
  __ccPdfSem?: { active: number; queue: (() => void)[] };
  __ccPdfRate?: Map<string, number[]>;
};
const sem = (g.__ccPdfSem ??= { active: 0, queue: [] });
const rate: Map<string, number[]> = (g.__ccPdfRate ??= new Map());

/** จำกัดจำนวนครั้งต่อผู้ใช้ (เก็บในหน่วยความจำของ process) */
function takeRate(userKey: string) {
  const now = Date.now();
  const hits = (rate.get(userKey) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_LIMIT) {
    rate.set(userKey, hits);
    throw new UserFacingError("สร้าง PDF บ่อยเกินไป — กรุณารอสักครู่แล้วลองใหม่", 429);
  }
  hits.push(now);
  rate.set(userKey, hits);
  // ล้างผู้ใช้ที่ไม่มีการใช้งานแล้ว ไม่ให้ Map โตไม่จำกัด
  if (rate.size > 1000) for (const [k, v] of rate) if (!v.some((t) => now - t < RATE_WINDOW_MS)) rate.delete(k);
}

/** semaphore: ทำพร้อมกันได้ MAX_CONCURRENT งาน คิวได้ MAX_QUEUE งาน เกินนั้นปฏิเสธทันที */
async function acquire() {
  if (sem.active < MAX_CONCURRENT) {
    sem.active++;
    return;
  }
  if (sem.queue.length >= MAX_QUEUE) throw new UserFacingError("ระบบกำลังสร้าง PDF จำนวนมาก — กรุณาลองใหม่ภายหลัง", 503);
  await new Promise<void>((resolve) => sem.queue.push(resolve)); // ได้สิทธิ์ต่อจากงานที่เสร็จ (active ไม่ลด)
}
function release() {
  const next = sem.queue.shift();
  if (next) next();
  else sem.active--;
}

let sandboxWarned = false;
const SANDBOX_HELP =
  "Chrome sandbox ใช้งานไม่ได้บนเซิร์ฟเวอร์ (No usable sandbox) — ผู้ดูแลระบบ: เพิ่ม AppArmor profile ให้ Chrome ของ Puppeteer " +
  "(Ubuntu 23.10+ บล็อก unprivileged user namespaces) หรือตั้ง env PUPPETEER_DISABLE_SANDBOX=1 แล้ว restart " +
  "/ Chrome sandbox unavailable: add an AppArmor profile for the Puppeteer Chrome binary or set PUPPETEER_DISABLE_SANDBOX=1";

/**
 * ฟอนต์ไทยสำหรับ Chromium บน Vercel: Noto Sans Thai (SIL OFL — lib/control/fonts/OFL.txt)
 * หน้าพิมพ์ใช้ "Leelawadee UI", Tahoma (ฟอนต์ของ Windows ไม่มีบนเซิร์ฟเวอร์) → Chrome ใช้ฟอนต์นี้แทนสำหรับตัวอักษรไทย
 * @sparticuz/chromium ตั้ง FONTCONFIG_PATH=/tmp/fonts — คัดลอกไฟล์ไปไว้ที่นั่น
 */
async function installThaiFont() {
  const { copyFile, mkdir, access } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const dir = process.env.FONTCONFIG_PATH || join(tmpdir(), "fonts");
  const dest = join(dir, "NotoSansThai.ttf");
  if (await access(dest).then(() => true, () => false)) return;
  await mkdir(dir, { recursive: true });
  await copyFile(join(process.cwd(), "lib/control/fonts/NotoSansThai.ttf"), dest);
}

/** เปิด Chrome หนึ่งครั้ง (ผู้เรียกพร้อมกันใช้ promise เดียวกัน — ไม่เปิด Chrome ซ้อนกัน) */
async function launchBrowser(): Promise<Browser> {
  // ค่าเริ่มต้น: ใช้ Chrome sandbox · --no-sandbox เฉพาะเมื่อรันเป็น root (Chrome ไม่ยอมเปิด sandbox ใต้ root)
  // หรือผู้ดูแลระบบตั้ง PUPPETEER_DISABLE_SANDBOX=1 เอง (เช่น Ubuntu 23.10+ ที่ AppArmor บล็อก user namespace)
  const runningAsRoot = process.getuid?.() === 0;
  const optOut = process.env.PUPPETEER_DISABLE_SANDBOX === "1";
  if (optOut && !sandboxWarned) {
    sandboxWarned = true;
    console.warn("[control:pdf] PUPPETEER_DISABLE_SANDBOX=1 — Chrome runs WITHOUT sandbox (prefer an AppArmor profile instead)");
  }
  const noSandbox = runningAsRoot || optOut;
  try {
    if (process.env.VERCEL) {
      // Vercel ไม่มี Chrome ติดตั้ง และไฟล์ระบบอ่านอย่างเดียว → ใช้ Chromium ที่แตกไฟล์ลง /tmp ตอนเปิดครั้งแรก
      const [{ default: chromium }, { default: core }] = await Promise.all([import("@sparticuz/chromium"), import("puppeteer-core")]);
      const executablePath = await chromium.executablePath(); // แตก Chromium + ฟอนต์พื้นฐานลง /tmp
      await installThaiFont(); // Chromium serverless ไม่มีฟอนต์ไทย — ต้องวางก่อนเปิด Chrome (fontconfig อ่านโฟลเดอร์ตอนเริ่ม)
      return await core.launch({ headless: true, args: chromium.args, executablePath, defaultViewport: { width: 1240, height: 1754 } });
    }
    const { default: puppeteer } = await import("puppeteer");
    return await puppeteer.launch({
      headless: true,
      args: [...(noSandbox ? ["--no-sandbox", "--disable-setuid-sandbox"] : []), "--disable-dev-shm-usage", "--font-render-hinting=none"],
    });
  } catch (e) {
    const msg = (e as Error)?.message ?? "";
    if (/Could not find Chrome|Browser was not found/i.test(msg))
      throw new UserFacingError("ยังไม่ได้ติดตั้ง Chrome สำหรับสร้าง PDF บนเซิร์ฟเวอร์ — แจ้งผู้ดูแลระบบ", 503);
    const ref = logInternal("pdf.launch", e);
    if (!noSandbox && /No usable sandbox|sandbox/i.test(msg)) {
      console.error(`[control:pdf] ref=${ref} ${SANDBOX_HELP}`);
      throw new UserFacingError(`${SANDBOX_HELP} (รหัสอ้างอิง ${ref})`, 503);
    }
    throw new UserFacingError(`เปิด Chrome สำหรับสร้าง PDF ไม่ได้ (รหัสอ้างอิง ${ref})`, 503);
  }
}

async function getBrowser(): Promise<Browser> {
  // มีการเปิดอยู่/เปิดแล้ว → ใช้ promise เดิม (กัน race ที่ผู้ใช้หลายคนเปิด Chrome พร้อมกันหลายตัว)
  const pending = g.__ccPdfBrowser;
  if (pending) {
    const current = await pending.catch(() => null);
    if (current?.connected) return current;
    // เปิดไม่สำเร็จ/หลุดไปแล้ว: ล้างเฉพาะถ้ายังเป็น promise เดิม (ผู้เรียกคนอื่นอาจเริ่มเปิดใหม่ไปแล้ว)
    if (g.__ccPdfBrowser === pending) g.__ccPdfBrowser = undefined;
    else if (g.__ccPdfBrowser) return getBrowser();
  }
  const launching = launchBrowser();
  g.__ccPdfBrowser = launching;
  try {
    const browser = await launching;
    browser.once("disconnected", () => {
      if (g.__ccPdfBrowser === launching) g.__ccPdfBrowser = undefined;
    });
    return browser;
  } catch (e) {
    if (g.__ccPdfBrowser === launching) g.__ccPdfBrowser = undefined;
    throw e;
  }
}

/** โดเมนของโปรเจกต์นี้บน Vercel (production + www/ไม่มี www, URL ของ deployment/branch) */
function vercelHosts() {
  const hosts = new Set<string>();
  for (const h of [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]) {
    if (!h) continue;
    const host = h.toLowerCase();
    hosts.add(host);
    hosts.add(host.startsWith("www.") ? host.slice(4) : `www.${host}`);
  }
  return hosts;
}

/**
 * ที่อยู่ที่ Chrome ใช้เปิดหน้าพิมพ์ (cookie session ของผู้ใช้ถูกส่งไปที่นี่ — ต้องเป็นเว็บเราเท่านั้น)
 * 1) env PDF_BASE_URL  2) บน Vercel: origin ของคำขอ เฉพาะเมื่อเป็นโดเมนของโปรเจกต์นี้ (กัน Host header ปลอม)  3) http://127.0.0.1:$PORT
 */
export function internalOrigin(requestOrigin?: string) {
  if (process.env.PDF_BASE_URL) return process.env.PDF_BASE_URL.replace(/\/+$/, "");
  if (process.env.VERCEL) {
    let u: URL | null = null;
    try {
      u = requestOrigin ? new URL(requestOrigin) : null;
    } catch {
      u = null;
    }
    if (u && u.protocol === "https:" && vercelHosts().has(u.hostname.toLowerCase())) return u.origin;
    throw new UserFacingError("ตั้งค่า PDF_BASE_URL ใน Vercel (เช่น https://www.absolutedesign.co.th) ก่อนสร้าง PDF", 503);
  }
  return `http://127.0.0.1:${process.env.PORT || 3000}`;
}

/**
 * path = หน้าพิมพ์ เช่น /control-company/print/quotations/<id> · sessionToken = cookie admin_session ของผู้ใช้
 * userKey = id ผู้ใช้ (ใช้จำกัดจำนวนครั้งต่อผู้ใช้)
 */
export async function renderPrintPdf(path: string, sessionToken: string, userKey: string, requestOrigin?: string): Promise<Uint8Array> {
  if (!path.startsWith("/control-company/print/")) throw new UserFacingError("Invalid print path", 400);
  takeRate(userKey);
  await acquire();
  try {
    const origin = internalOrigin(requestOrigin);
    const browser = await getBrowser();
    const context = await browser.createBrowserContext(); // incognito: cookie jar แยกต่อคำขอ
    try {
      await context.setCookie({
        name: SESSION_COOKIE,
        value: sessionToken,
        domain: new URL(origin).hostname,
        path: "/",
        httpOnly: true,
        secure: origin.startsWith("https:"),
        sameSite: "Lax",
      });
      const page = await context.newPage();
      await page.setRequestInterception(true);
      page.on("request", (r) => {
        if (r.isInterceptResolutionHandled()) return;
        const url = r.url();
        let allowed = url.startsWith("data:") || url.startsWith("blob:");
        if (!allowed) {
          try {
            allowed = new URL(url).origin === origin;
          } catch {
            allowed = false;
          }
        }
        if (allowed) r.continue().catch(() => {});
        else r.abort("blockedbyclient").catch(() => {});
      });
      // preview=1 → หน้าพิมพ์ไม่สั่ง window.print() และไม่เรียกบันทึกซ้ำ
      const res = await page.goto(`${origin}${path}?preview=1`, { waitUntil: "load", timeout: 30_000 });
      if (!res || res.status() >= 400) throw new UserFacingError(`เปิดหน้าพิมพ์ไม่ได้ (HTTP ${res?.status() ?? "-"})`, 502);
      // รอเนื้อหาเอกสารจริง (หัวกระดาษ) แทนข้อความ "กำลังโหลด..." แล้วรอฟอนต์
      await page.waitForSelector(".sheet .lh", { timeout: 20_000 });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }); // ปุ่ม dev tools ตอน next dev
      return await page.pdf({ format: "A4", preferCSSPageSize: true, printBackground: true });
    } finally {
      await context.close().catch(() => {}); // ปิด context = ทิ้ง cookie session และทุกหน้า
    }
  } finally {
    release();
  }
}
