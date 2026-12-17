import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, createSession, sessionCookieOptions } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { ROLES, samePerms, sanitizePerms } from "@/lib/permissions";
import { TURNSTILE_LOGIN_ACTION, turnstileMode, verifyTurnstile } from "@/lib/site/turnstile";
import { clientIpFrom } from "@/lib/request-ip";

// แฮชหลอกไว้เทียบเมื่อไม่พบอีเมล ให้เวลาตอบสนองใกล้เคียงกัน (เดาไม่ได้ว่าอีเมลไหนมีในระบบ)
const DUMMY_HASH = "$2b$12$FvOLVupkNXA10AVZZWTzAugCpft4BzIzgpmz/FbY1f6YDy0q5MmBm";
const FAIL = "อีเมลหรือรหัสผ่านไม่ถูกต้อง";

// กันเดารหัสผ่าน (M-01, A-N1, A-N2): นับจากตาราง admin_audit_logs (ใช้ได้แม้รันหลาย process)
// · ต่อ (อีเมล, IP): 5 ครั้ง / 15 นาที (นับเฉพาะหลังล็อกอินสำเร็จครั้งล่าสุดจาก IP นั้น)
//   → ผู้โจมตีจาก IP อื่นล็อกบัญชีของผู้ใช้จริงไม่ได้
// · ต่อ IP: 20 ครั้ง / 15 นาที (ทุกอีเมลรวมกัน)
// · ต่ออีเมล (ทุก IP รวมกัน): 50 ครั้ง / 15 นาที — เพดานสูงกันการเดาแบบกระจายหลาย IP
// นับเหมือนกันทั้งอีเมลที่มีและไม่มีในระบบ → ผลตอบกลับไม่บอกว่าอีเมลมีอยู่หรือไม่
//
// กันยิงพร้อมกันเกินเพดาน: ก่อนตรวจรหัสผ่าน "จองสิทธิ์" ด้วยการเพิ่มแถว login.pending ใน transaction
// ที่ล็อก pg_advisory_xact_lock ตามอีเมลและ IP (นับ + เพิ่มเป็นจังหวะเดียว) แล้วค่อยเปลี่ยนแถวนั้นเป็น
// login.fail / login.success หลังตรวจรหัสผ่าน · แถว pending ที่ค้าง (process ล้ม) นับเป็นครั้งที่ไม่สำเร็จ
const WINDOW_MS = 15 * 60_000;
const MAX_PER_EMAIL_IP = 5;
const MAX_PER_IP = 20;
const MAX_PER_EMAIL = 50;
const LOCKED = "พยายามเข้าสู่ระบบไม่สำเร็จหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่";
const COUNTED = ["login.fail", "login.pending"];
const LOCK_NS_EMAIL = 74201; // namespace ของ advisory lock (กันชนกับ lock อื่นในระบบ)
const LOCK_NS_IP = 74202;

// อีเมลที่ดูไม่ใช่อีเมล → ไม่เก็บข้อความที่ผู้ใช้พิมพ์ลง log (อาจเป็นรหัสผ่านที่พิมพ์ผิดช่อง)
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

type Reserve = { id: string } | { throttled: "email_ip" | "ip" | "email" };

async function reserveAttempt(key: string, ip: string, userAgent: string): Promise<Reserve> {
  return prisma.$transaction(async (tx) => {
    // ล็อกตามลำดับเดิมเสมอ (อีเมลก่อน IP) → ไม่เกิด deadlock · ปล่อยเองเมื่อจบ transaction
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_NS_EMAIL}::int4, hashtext(${key}::text))`;
    if (ip) await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_NS_IP}::int4, hashtext(${ip}::text))`;

    const since = new Date(Date.now() - WINDOW_MS);
    const lastOk = await tx.adminAuditLog.findFirst({
      where: { action: "login.success", target: key, ip, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    const [byEmailIp, byIp, byEmail] = await Promise.all([
      tx.adminAuditLog.count({
        where: { action: { in: COUNTED }, target: key, ip, createdAt: { gt: lastOk?.createdAt ?? since } },
      }),
      ip ? tx.adminAuditLog.count({ where: { action: { in: COUNTED }, ip, createdAt: { gte: since } } }) : 0,
      tx.adminAuditLog.count({ where: { action: { in: COUNTED }, target: key, createdAt: { gte: since } } }),
    ]);
    if (byEmailIp >= MAX_PER_EMAIL_IP) return { throttled: "email_ip" as const };
    if (byIp >= MAX_PER_IP) return { throttled: "ip" as const };
    // เพดานรวมต่ออีเมลไม่ใช้กับคู่ (อีเมล, IP) ที่เพิ่งเข้าสู่ระบบสำเร็จ → ผู้โจมตีหลาย IP ล็อกผู้ใช้จริงจากเครื่องประจำไม่ได้
    if (byEmail >= MAX_PER_EMAIL && !lastOk) return { throttled: "email" as const };

    const row = await tx.adminAuditLog.create({
      data: { action: "login.pending", target: key, ip, userAgent, detail: {} },
      select: { id: true },
    });
    return { id: row.id };
  });
}

/** เปลี่ยนแถวที่จองไว้เป็นผลจริง (login.fail / login.success) */
async function settleAttempt(
  id: string,
  action: "login.fail" | "login.success",
  data: { actor?: { id: string; email: string }; detail?: Record<string, unknown> } = {}
) {
  await prisma.adminAuditLog
    .update({
      where: { id },
      data: {
        action,
        actorId: data.actor?.id ?? null,
        actorEmail: data.actor?.email ?? "",
        detail: (data.detail ?? {}) as object,
      },
    })
    .catch((e) => console.error("[audit] login settle failed", (e as Error).message));
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body?.email ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(body?.password ?? "");
  if (!email || !password) return NextResponse.json({ message: FAIL }, { status: 401 });
  const ip = clientIpFrom(req.headers);
  // CAPTCHA (Cloudflare Turnstile) ก่อนนับครั้ง/ตรวจรหัสผ่าน — บอตที่ไม่มี token ไม่แตะฐานข้อมูลและไม่ทำให้บัญชีถูกล็อก
  // ตั้งค่าไม่ครบ (site key แต่ไม่มี secret) → ปฏิเสธ (fail closed) · ไม่ได้ตั้งเลย → ข้าม (ยังมีการล็อกตามจำนวนครั้ง)
  const captchaMode = turnstileMode();
  if (captchaMode === "misconfig")
    return NextResponse.json({ message: "ระบบตรวจสอบ (CAPTCHA) ตั้งค่าไม่ครบ กรุณาแจ้งผู้ดูแลระบบ" }, { status: 503 });
  if (captchaMode === "on") {
    const host = req.headers.get("host") || new URL(req.url).host;
    if (!(await verifyTurnstile(String(body?.turnstileToken ?? ""), ip, host, TURNSTILE_LOGIN_ACTION)))
      return NextResponse.json({ message: "กรุณายืนยันว่าไม่ใช่บอต แล้วลองเข้าสู่ระบบอีกครั้ง" }, { status: 400 });
  }
  const userAgent = (req.headers.get("user-agent") ?? "").slice(0, 300);
  const validEmail = EMAIL_RE.test(email);
  const key = validEmail ? email : "(invalid)";

  const r = await reserveAttempt(key, ip, userAgent);
  if ("throttled" in r) {
    // บันทึกการถูกล็อกครั้งเดียวต่อช่วงเวลา (กันตาราง log โตจากการยิงซ้ำ)
    const logged = await prisma.adminAuditLog.count({
      where: { action: "login.locked", target: key, ip, createdAt: { gte: new Date(Date.now() - WINDOW_MS) } },
    });
    if (!logged) await audit("login.locked", { target: key, detail: { by: r.throttled } });
    return NextResponse.json(
      { message: LOCKED },
      { status: 429, headers: { "Retry-After": String(WINDOW_MS / 1000) } }
    );
  }

  // regex ใช้เลือก key ของการนับ/บันทึกเท่านั้น — ค้นผู้ใช้ด้วยอีเมลที่พิมพ์จริงเสมอ (อีเมลที่สร้างได้แต่ไม่ผ่าน regex ยังเข้าสู่ระบบได้)
  const user = await prisma.adminUser.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !user.passwordHash || !ok) {
    await settleAttempt(r.id, "login.fail", {
      detail: { reason: !validEmail ? "invalid_email" : !user ? "unknown_email" : !user.passwordHash ? "no_password" : "bad_password" },
    });
    return NextResponse.json({ message: FAIL }, { status: 401 });
  }
  if (user.status !== "active") {
    await settleAttempt(r.id, "login.fail", { detail: { reason: "suspended" } });
    return NextResponse.json({ message: "บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ" }, { status: 403 });
  }

  const { token, expiresAt } = await createSession(user.id, {
    userAgent: req.headers.get("user-agent"),
    ip: ip || null,
  });
  // เจ้าของระบบที่สิทธิ์เก็บไว้เก่ากว่าเมนูใหม่ → ปรับเป็นชุดเต็มของเจ้าของระบบ (A-N4)
  const normalizeOwner = user.role === "owner" && !samePerms(sanitizePerms(user.permissions), ROLES.owner.permissions);
  await prisma.adminUser.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date(), ...(normalizeOwner ? { permissions: ROLES.owner.permissions } : {}) },
  });
  // ล้าง session ที่หมดอายุแล้วของผู้ใช้คนนี้
  await prisma.adminSession.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
  await settleAttempt(r.id, "login.success", {
    actor: { id: user.id, email: user.email },
    detail: normalizeOwner ? { ownerPermissionsNormalized: true } : {},
  });

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(req, expiresAt));
  return res;
}
