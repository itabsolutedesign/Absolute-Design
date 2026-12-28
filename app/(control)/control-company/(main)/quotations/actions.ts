"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/control/db";
import { controlUser, deniedMessage, getCurrentUser } from "@/lib/control/session";
import { nextQuotationSeq } from "@/lib/control/queries";
import { audit } from "@/lib/audit";
import { MAX_AMOUNT, MAX_ITEMS, ValidationError, WHT_RATES, dateOf, numberOf, oneOf, optId, optText } from "@/lib/control/validate";

export type QuotationInput = {
  id?: string | null; // มี = แก้ไขใบเดิม
  date: string; // yyyy-mm-dd
  yearBE: number;
  month: number;
  seq?: number | null; // ว่าง = เลขถัดไปอัตโนมัติ
  revise: number;
  customerId: string | null;
  validity: string | null;
  paymentTerm: string | null;
  discountType: "AMOUNT" | "PERCENT";
  discountValue: number;
  whtRate: number;
  items: { detail: string; workType: string | null; qty: number; unit: string | null; unitPrice: number; unitCost: number | null }[];
};

export type SaveResult = { ok: true; id: string; number: string } | { ok: false; error: string };
type R = { ok: true; message?: string; redirect?: string } | { ok: false; error: string };

const r2 = (n: number) => Math.round(n * 100) / 100;
const qtNumber = (yearBE: number, month: number, seq: number, revise: number) =>
  `QT${String(yearBE).slice(2)}${String(month).padStart(2, "0")} - ${String(seq).padStart(3, "0")}${revise ? ` - R${String(revise).padStart(2, "0")}` : ""}`;

/** ตรวจและแปลงข้อมูลจากฟอร์ม (ข้อมูลจาก client เชื่อไม่ได้ — ต้องตรวจชนิด ช่วงค่า และความยาวทุกช่อง) */
function parseQuotation(raw: unknown) {
  if (!raw || typeof raw !== "object") throw new ValidationError("ข้อมูลใบเสนอราคาไม่ถูกต้อง");
  const input = raw as Record<string, unknown>;
  if (!Array.isArray(input.items)) throw new ValidationError("รายการไม่ถูกต้อง");
  if (input.items.length > MAX_ITEMS) throw new ValidationError(`รายการต้องไม่เกิน ${MAX_ITEMS} บรรทัด`);
  const discountType = oneOf(input.discountType, ["AMOUNT", "PERCENT"] as const, "ชนิดส่วนลด");
  const items = input.items.map((x, k) => {
    if (!x || typeof x !== "object") throw new ValidationError(`รายการที่ ${k + 1} ไม่ถูกต้อง`);
    const i = x as Record<string, unknown>;
    if (typeof i.detail !== "string") throw new ValidationError(`รายละเอียดรายการที่ ${k + 1} ไม่ถูกต้อง`);
    const detail = i.detail.replace(/\r\n?/g, "\n");
    if (detail.length > 5000) throw new ValidationError(`รายละเอียดรายการที่ ${k + 1} ยาวเกิน 5,000 ตัวอักษร`);
    return {
      detail,
      workType: optText(i.workType, `ประเภทงานรายการที่ ${k + 1} `, 100),
      qty: numberOf(i.qty ?? 0, `จำนวนรายการที่ ${k + 1} `, { max: 1_000_000_000 }),
      unit: optText(i.unit, `หน่วยรายการที่ ${k + 1} `, 50),
      unitPrice: numberOf(i.unitPrice ?? 0, `ราคาต่อหน่วยรายการที่ ${k + 1} `),
      unitCost: i.unitCost == null ? null : numberOf(i.unitCost, `ต้นทุนรายการที่ ${k + 1} `),
    };
  });
  return {
    id: optId(input.id, "ใบเสนอราคา"),
    date: input.date,
    yearBE: numberOf(input.yearBE, "ปี QT ", { min: 0, max: 9999, integer: true }),
    month: numberOf(input.month, "เดือน QT ", { min: 0, max: 99, integer: true }),
    seq: input.seq == null || input.seq === 0 ? null : numberOf(input.seq, "ลำดับ QT ", { min: 1, max: 999, integer: true }),
    revise: numberOf(input.revise ?? 0, "Revise ", { max: 99, integer: true }),
    customerId: optId(input.customerId, "ลูกค้า"),
    validity: optText(input.validity, "Validity ", 200),
    paymentTerm: optText(input.paymentTerm, "เงื่อนไขการชำระเงิน", 500),
    discountType,
    discountValue: numberOf(input.discountValue ?? 0, "ส่วนลด", { max: discountType === "PERCENT" ? 100 : MAX_AMOUNT }),
    whtRate: oneOf(input.whtRate, WHT_RATES, "อัตราหัก ณ ที่จ่าย"),
    items,
  };
}

const denied = (a: "create" | "edit" | "delete") => ({ ok: false as const, error: deniedMessage(a) });
const isId = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,64}$/.test(v);

export async function saveQuotation(raw: QuotationInput): Promise<SaveResult> {
  // ตรวจสิทธิ์ก่อนตรวจข้อมูล (มี id = แก้ไข · ไม่มี = เพิ่ม)
  const rawId = raw && typeof raw === "object" ? (raw as { id?: unknown }).id : null;
  const level = rawId == null || rawId === "" ? "create" : "edit";
  if (!(await controlUser(level))) return denied(level);
  let input: ReturnType<typeof parseQuotation>;
  try {
    input = parseQuotation(raw);
  } catch (e) {
    if (e instanceof ValidationError) return { ok: false, error: e.message };
    throw e;
  }
  const items = input.items.filter((i) => i.detail.trim() || i.qty || i.unitPrice);
  if (!input.customerId) return { ok: false, error: "กรุณาเลือกลูกค้า" };
  if (items.length === 0) return { ok: false, error: "กรุณากรอกรายละเอียดงานอย่างน้อย 1 รายการ" };
  if (items.some((i) => !i.detail.trim())) return { ok: false, error: "กรุณากรอกรายละเอียดของทุกรายการ" };
  if (items.some((i) => !(i.qty > 0))) return { ok: false, error: "จำนวนต้องมากกว่า 0 ทุกรายการ" };
  if (items.some((i) => i.unitPrice < 0 || (i.unitCost ?? 0) < 0)) return { ok: false, error: "ราคาและต้นทุนต้องไม่ติดลบ" };
  if (!(input.month >= 1 && input.month <= 12)) return { ok: false, error: "เดือน QT ไม่ถูกต้อง" };
  if (!(input.yearBE >= 2500 && input.yearBE <= 2700)) return { ok: false, error: "ปี QT ต้องเป็น พ.ศ. เช่น 2569" };
  let date: Date;
  try { date = dateOf(input.date, "วันที่"); } catch { return { ok: false, error: "วันที่ไม่ถูกต้อง" }; }
  if (items.some((i) => i.qty * i.unitPrice > MAX_AMOUNT)) return { ok: false, error: "ยอดเงินของรายการสูงเกินไป" };
  const customer = await prisma.customer.findUnique({ where: { id: input.customerId }, select: { id: true } });
  if (!customer) return { ok: false, error: "ไม่พบลูกค้าที่เลือก" };

  const subtotal = r2(items.reduce((s, i) => s + i.qty * i.unitPrice, 0));
  if (subtotal > MAX_AMOUNT) return { ok: false, error: "ยอดรวมสูงเกินไป" };
  const discount = r2(input.discountType === "PERCENT" ? (subtotal * input.discountValue) / 100 : input.discountValue);
  if (discount < 0 || discount > subtotal) return { ok: false, error: "ส่วนลดต้องไม่เกินยอดก่อนส่วนลด" };
  const beforeVat = r2(subtotal - discount);
  const vat = r2(beforeVat * 0.07);
  const total = r2(beforeVat + vat);
  // หัก ณ ที่จ่าย (ตามต้นแบบ): ฐาน = รายการงานบริการ / งานซ่อม เฉลี่ยส่วนลดตามสัดส่วน · ต้องระบุประเภทงานทุกรายการที่มีราคา
  if (input.whtRate > 0 && items.some((i) => i.unitPrice && !i.workType)) return { ok: false, error: "หัก ณ ที่จ่าย: กรุณาเลือกประเภทงานให้ครบทุกรายการที่มีราคา (หักเฉพาะงานบริการ / งานซ่อม)" };
  const serviceSub = items.filter((i) => i.workType === "งานบริการ" || i.workType === "งานซ่อม").reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const wht = r2(subtotal ? ((serviceSub * (beforeVat / subtotal)) * input.whtRate) / 100 : 0);

  const existing = input.id ? await prisma.quotation.findUnique({ where: { id: input.id }, select: { seq: true } }) : null;
  if (input.id && !existing) return { ok: false, error: "ไม่พบใบเสนอราคานี้แล้ว อาจถูกลบไปก่อนหน้า" };
  const seq = input.seq || (existing ? existing.seq : await nextQuotationSeq(input.yearBE, input.month));
  const number = qtNumber(input.yearBE, input.month, seq, input.revise);

  // ผู้สร้าง = ผู้ดูแลที่ล็อกอินอยู่ (เก็บใน cc_users ตามอีเมล)
  const me = await getCurrentUser();
  const user = me?.email
    ? await prisma.user.upsert({ where: { email: me.email }, update: { name: me.name }, create: { email: me.email, name: me.name } })
    : null;

  const data = {
    number, yearBE: input.yearBE, month: input.month, seq, revise: input.revise, date,
    customerId: input.customerId, validity: input.validity, paymentTerm: input.paymentTerm,
    discountType: input.discountType, discountValue: input.discountValue, whtRate: input.whtRate,
    subtotal, discount, beforeVat, vat, total, wht, net: r2(total - wht),
  };
  const itemRows = items.map((i, idx) => ({
    lineNo: idx + 1, detail: i.detail, workType: i.workType, qty: i.qty, unit: i.unit, unitPrice: i.unitPrice, unitCost: i.unitCost, amount: r2(i.qty * i.unitPrice),
  }));

  try {
    const q = input.id
      ? await prisma.$transaction(async (tx) => {
          await tx.quotationItem.deleteMany({ where: { quotationId: input.id! } });
          return tx.quotation.update({ where: { id: input.id! }, data: { ...data, items: { create: itemRows } } });
        })
      : await prisma.quotation.create({ data: { ...data, status: "DRAFT", createdById: user?.id, items: { create: itemRows } } });
    revalidatePath("/control-company/register");
    revalidatePath("/control-company/quotations");
    return { ok: true, id: q.id, number };
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { ok: false, error: `เลข ${number} มีอยู่แล้ว — เปลี่ยนลำดับหรือ Revise` };
    console.error(e);
    return { ok: false, error: "บันทึกไม่สำเร็จ" };
  }
}

/** ทำ Revise ใหม่: คัดลอกใบเดิม เพิ่มเลข Revise */
export async function reviseQuotation(id: string): Promise<R> {
  if (!(await controlUser("create"))) return denied("create");
  if (!isId(id)) return { ok: false, error: "ไม่พบใบเสนอราคา" };
  const q = await prisma.quotation.findUnique({ where: { id }, include: { items: true } });
  if (!q) return { ok: false, error: "ไม่พบใบเสนอราคา" };
  const max = await prisma.quotation.findFirst({ where: { yearBE: q.yearBE, month: q.month, seq: q.seq }, orderBy: { revise: "desc" }, select: { revise: true } });
  const revise = (max?.revise ?? q.revise) + 1;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id: _id, createdAt, updatedAt, items, number, ...rest } = q;
  const copy = await prisma.quotation.create({
    data: {
      ...rest, revise, number: qtNumber(q.yearBE, q.month, q.seq, revise), status: "DRAFT",
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- ตัด id / quotationId ออกก่อนคัดลอกรายการ
      items: { create: items.map(({ id: _i, quotationId: _q, ...it }) => it) },
    },
  });
  revalidatePath("/control-company/register");
  return { ok: true, redirect: `/control-company/quotations?id=${copy.id}` };
}

export async function deleteQuotation(id: string): Promise<R> {
  const me = await controlUser("delete");
  if (!me) return denied("delete");
  if (!isId(id)) return { ok: false, error: "ไม่พบใบเสนอราคา" };
  try {
    // งาน / PO และ Service Report ที่อ้างถึงใบนี้ยังอยู่ครบ — แค่ตัดการอ้างอิง (quotationId = null) แล้วลบใบเสนอราคา
    // ทำใน transaction เดียว: สำเร็จทั้งหมด หรือไม่เปลี่ยนอะไรเลย (รายการในใบเสนอราคาลบตามด้วย onDelete: Cascade)
    const { q, jobs, srs } = await prisma.$transaction(async (tx) => {
      const jobs = await tx.job.updateMany({ where: { quotationId: id }, data: { quotationId: null } });
      const srs = await tx.serviceReport.updateMany({ where: { quotationId: id }, data: { quotationId: null } });
      const q = await tx.quotation.delete({ where: { id }, select: { number: true } });
      return { q, jobs: jobs.count, srs: srs.count };
    });
    await audit("control.quotation.delete", { actor: { id: me.id, email: me.email }, target: id, detail: { number: q.number, unlinkedJobs: jobs, unlinkedServiceReports: srs } });
    if (jobs + srs) {
      revalidatePath("/control-company/jobs");
      revalidatePath("/control-company/services");
    }
  } catch (e) {
    if ((e as { code?: string }).code === "P2025") return { ok: false, error: "ไม่พบใบเสนอราคานี้แล้ว อาจถูกลบไปก่อนหน้า" };
    console.error(e);
    return { ok: false, error: "ลบไม่สำเร็จ" };
  }
  revalidatePath("/control-company/register");
  return { ok: true };
}

/** สร้างงาน / PO จากใบเสนอราคา
 *  กันกดซ้ำ/พร้อมกัน: ใน transaction เดียว ล็อก advisory ตาม id ใบเสนอราคา (pg_advisory_xact_lock — ปลดเองเมื่อจบ transaction)
 *  แล้วตรวจว่ายังไม่มีงานภายใต้ล็อก → คำขอที่สองรอล็อกแล้วเห็นงานที่คำขอแรกสร้าง */
export async function createJobFromQuotation(id: string): Promise<R> {
  if (!(await controlUser("create"))) return denied("create");
  if (!(await controlUser("edit"))) return denied("edit"); // เปลี่ยนสถานะใบเสนอราคาเป็น "ลูกค้าตอบรับ" ด้วย
  if (!isId(id)) return { ok: false, error: "ไม่พบใบเสนอราคา" };
  const result = await prisma.$transaction(async (tx): Promise<R | null> => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('cc_job_from_quotation'), hashtext(${id}))`;
    const q = await tx.quotation.findUnique({ where: { id }, include: { items: { orderBy: { lineNo: "asc" }, take: 1 } } });
    if (!q) return { ok: false, error: "ไม่พบใบเสนอราคา" };
    if (!q.customerId) return { ok: false, error: "ใบเสนอราคานี้ยังไม่มีลูกค้า" };
    const exists = await tx.job.findFirst({ where: { quotationId: id }, select: { id: true } });
    if (exists) return { ok: false, error: "ใบเสนอราคานี้มีงานอยู่แล้ว ดูได้ที่หน้างานและ PO" };
    const title = (q.items[0]?.detail ?? q.number).replace(/\*\*|__/g, "").split("\n")[0].slice(0, 120);
    await tx.job.create({ data: { title, customerId: q.customerId, quotationId: q.id, amount: q.beforeVat, status: "WAITING_PO" } });
    await tx.quotation.update({ where: { id }, data: { status: "ACCEPTED" } });
    return null;
  }).catch((e: unknown): R => {
    console.error(e);
    return { ok: false, error: "สร้างงานไม่สำเร็จ" };
  });
  if (result) return result;
  revalidatePath("/control-company/jobs");
  return { ok: true, redirect: "/control-company/jobs" };
}
