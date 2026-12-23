"use server";
import { controlUser, deniedMessage } from "@/lib/control/session";
import { MAX_AMOUNT } from "@/lib/control/validate";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import type { JobStatus } from "@/lib/control/db";
import { prisma } from "@/lib/control/db";
import { s, n, d, fail, ok, prismaError } from "./util";

const STATUSES: JobStatus[] = ["WAITING_PO", "PO_RECEIVED", "APPROVED", "IN_PROGRESS", "ORDERING", "WAITING_PARTS", "READY_TO_SHIP", "DELIVERED", "CUSTOMER_SIGNED", "CLOSED"];
const ymd = (x: Date | null | undefined) => (x ? x.toISOString().slice(0, 10) : null);

/** บันทึกประวัติงาน (สถานะ / กำหนดส่ง / ส่งมอบ) — ไม่ให้การบันทึกประวัติทำให้งานหลักล้ม */
async function logEvent(jobId: string, kind: "status" | "ship" | "delivery", fromValue: string | null, toValue: string | null, actorEmail?: string | null, note?: string | null) {
  if (fromValue === toValue && !note) return;
  try { await prisma.jobEvent.create({ data: { jobId, kind, fromValue, toValue, actorEmail: actorEmail ?? null, note: note ?? null } }); } catch { /* ignore */ }
}

/** ตรวจกฎตามต้นแบบ: สถานะส่งมอบต้องมีวันที่ส่งจริง · ลูกค้าเซ็นรับต้องมีวันที่รับ · งานที่ปิดแล้วแก้ไม่ได้ */
function statusRule(status: JobStatus, v: { deliveredAt: Date | null; receivedAt: Date | null; poNumber: string | null }) {
  if ((status === "DELIVERED" || status === "CUSTOMER_SIGNED") && !v.deliveredAt) return "สถานะนี้ต้องระบุวันที่ส่งจริงก่อน (ใช้ปุ่ม ส่งของ / เซ็นรับ)";
  if (status === "CUSTOMER_SIGNED" && !v.receivedAt) return "ลูกค้าเซ็นรับแล้ว ต้องระบุวันที่ลูกค้ารับ (ใช้ปุ่ม ส่งของ / เซ็นรับ)";
  if (status === "PO_RECEIVED" && !v.poNumber) return "ได้รับ PO แล้ว ต้องระบุเลข PO";
  return null;
}
const isId = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,64}$/.test(v);
const denied = (a: "create" | "edit" | "delete") => fail(deniedMessage(a));
const done = () => { revalidatePath("/control-company/jobs"); revalidatePath("/control-company/overview"); };

export async function saveJob(fd: FormData) {
  const id = s(fd, "id");
  if (!(await controlUser(id ? "edit" : "create"))) return denied(id ? "edit" : "create");
  if (id && !isId(id)) return fail("ไม่พบงานนี้");
  const title = s(fd, "title");
  const customerId = s(fd, "customerId");
  if (title && title.length > 500) return fail("ชื่องานยาวเกิน 500 ตัวอักษร");
  const status = s(fd, "status") as JobStatus | null;
  if (!title) return fail("กรุณากรอกชื่องาน");
  if (!customerId) return fail("กรุณาเลือกลูกค้า");
  if (!status || !STATUSES.includes(status)) return fail("สถานะไม่ถูกต้อง");
  const amount = n(fd, "amount");
  if (amount != null && !Number.isFinite(amount)) return fail("มูลค่างานต้องเป็นตัวเลข");
  if (amount != null && (amount < 0 || amount > MAX_AMOUNT)) return fail(`มูลค่างานต้องอยู่ระหว่าง 0 ถึง ${MAX_AMOUNT.toLocaleString()}`);
  const data = {
    title, customerId, status, quotationId: s(fd, "quotationId"), poNumber: s(fd, "poNumber"), poDate: d(fd, "poDate"),
    shipDate: d(fd, "shipDate"), deliveredAt: d(fd, "deliveredAt"), amount,
  };
  const me = await controlUser(id ? "edit" : "create");
  try {
    const before = id ? await prisma.job.findUnique({ where: { id }, select: { status: true, shipDate: true, receivedAt: true } }) : null;
    if (id && !before) return fail("ไม่พบงานนี้");
    if (before?.status === "CLOSED" && status === "CLOSED") return fail("งานนี้ปิดแล้ว แก้ไขไม่ได้ (เปลี่ยนสถานะออกจาก ปิดงาน ก่อนถ้าต้องการแก้)");
    const rule = statusRule(status, { deliveredAt: data.deliveredAt, receivedAt: before?.receivedAt ?? null, poNumber: data.poNumber });
    if (rule) return fail(rule);
    // ใบเสนอราคาต้องเป็นของลูกค้าเดียวกัน · เลข PO ห้ามซ้ำในลูกค้าเดียวกัน
    if (data.quotationId) {
      const qt = await prisma.quotation.findUnique({ where: { id: data.quotationId }, select: { customerId: true } });
      if (!qt) return fail("ไม่พบใบเสนอราคา");
      if (qt.customerId && qt.customerId !== customerId) return fail("ใบเสนอราคานี้เป็นของลูกค้ารายอื่น");
    }
    if (data.poNumber) {
      const dup = await prisma.job.findFirst({ where: { customerId, poNumber: data.poNumber, ...(id ? { id: { not: id } } : {}) }, select: { title: true } });
      if (dup) return fail(`เลข PO ${data.poNumber} ของลูกค้านี้มีอยู่แล้วในงาน "${dup.title}"`);
    }
    const saved = id ? await prisma.job.update({ where: { id }, data }) : await prisma.job.create({ data });
    await logEvent(saved.id, "status", before?.status ?? null, status, me?.email);
    await logEvent(saved.id, "ship", ymd(before?.shipDate), ymd(data.shipDate), me?.email);
  } catch (e) { return prismaError(e); }
  done();
  return ok();
}

export async function updateJobStatus(id: string, status: string) {
  if (!(await controlUser("edit"))) return denied("edit");
  if (!isId(id)) return fail("ไม่พบงานนี้");
  if (!STATUSES.includes(status as JobStatus)) return fail("สถานะไม่ถูกต้อง");
  const me = await controlUser("edit");
  try {
    const j = await prisma.job.findUnique({ where: { id }, select: { status: true, deliveredAt: true, receivedAt: true, poNumber: true } });
    if (!j) return fail("ไม่พบงานนี้");
    const rule = statusRule(status as JobStatus, j);
    if (rule) return fail(rule);
    await prisma.job.update({ where: { id }, data: { status: status as JobStatus } });
    await logEvent(id, "status", j.status, status, me?.email);
  } catch (e) { return prismaError(e); }
  done();
  return ok();
}

export async function deleteJob(id: string) {
  const me = await controlUser("delete");
  if (!me) return denied("delete");
  if (!isId(id)) return fail("ไม่พบงานนี้");
  const docs = await prisma.document.count({ where: { jobId: id } });
  if (docs) return fail(`ลบไม่ได้ งานนี้มีเอกสารผูกอยู่ ${docs} รายการ`);
  try {
    const j = await prisma.job.delete({ where: { id }, select: { title: true, poNumber: true } });
    await audit("control.job.delete", { actor: { id: me.id, email: me.email }, target: id, detail: { title: j.title, poNumber: j.poNumber } });
  } catch (e) { return prismaError(e); }
  done();
  return ok();
}

export async function closeJob(id: string) {
  if (!(await controlUser("edit"))) return denied("edit");
  if (!isId(id)) return fail("ไม่พบงานนี้");
  const me = await controlUser("edit");
  try {
    const j = await prisma.job.findUnique({ where: { id }, select: { status: true } });
    if (!j) return fail("ไม่พบงานนี้");
    if (j.status === "CLOSED") return fail("งานนี้ปิดแล้ว");
    await prisma.job.update({ where: { id }, data: { status: "CLOSED" } });
    await logEvent(id, "status", j.status, "CLOSED", me?.email, "ปิดงานจากหน้าตรวจขั้นตอน");
  } catch (e) { return prismaError(e); }
  done();
  return ok("ปิดงานแล้ว");
}

/** ส่งของ / ลูกค้าเซ็นรับ (ตามต้นแบบ): บันทึกข้อมูลส่งมอบ + เปลี่ยนสถานะงาน + ผูก Service Report — ไม่ปิดงานหรือแตะยอดเงิน */
export async function saveDelivery(fd: FormData) {
  const me = await controlUser("edit");
  if (!me) return denied("edit");
  const id = s(fd, "id");
  if (!isId(id)) return fail("ไม่พบงานนี้");
  const stage = s(fd, "stage");
  if (!stage || !["PREPARE", "DELIVERED", "CUSTOMER_SIGNED"].includes(stage)) return fail("กรุณาเลือกสถานะการส่ง");
  const deliveredAt = d(fd, "deliveredAt"), receivedAt = d(fd, "receivedAt");
  const receiver = s(fd, "receiver"), deliveryNumber = s(fd, "deliveryNumber"), deliveryNote = s(fd, "deliveryNote");
  const serviceReportId = s(fd, "serviceReportId");
  if ((receiver?.length ?? 0) > 200 || (deliveryNumber?.length ?? 0) > 100 || (deliveryNote?.length ?? 0) > 2000) return fail("ข้อความยาวเกินไป");
  if (stage !== "PREPARE" && !deliveredAt) return fail("กรุณาระบุวันที่ส่งจริง");
  if (stage === "CUSTOMER_SIGNED" && !receivedAt) return fail("กรุณาระบุวันที่ลูกค้ารับ");
  if (stage === "CUSTOMER_SIGNED" && !receiver) return fail("กรุณาระบุชื่อผู้รับ");
  if (deliveredAt && receivedAt && receivedAt < deliveredAt) return fail("วันที่ลูกค้ารับต้องไม่ก่อนวันที่ส่ง");
  try {
    const j = await prisma.job.findUnique({ where: { id }, select: { status: true, customerId: true } });
    if (!j) return fail("ไม่พบงานนี้");
    if (j.status === "CLOSED") return fail("งานนี้ปิดแล้ว แก้ไขไม่ได้");
    if (serviceReportId) {
      if (!isId(serviceReportId)) return fail("ไม่พบ Service Report");
      const sr = await prisma.serviceReport.findUnique({ where: { id: serviceReportId }, select: { customerId: true } });
      if (!sr || sr.customerId !== j.customerId) return fail("Service Report ต้องเป็นของลูกค้าเดียวกับงาน");
    }
    const status: JobStatus = stage === "PREPARE" ? (j.status === "DELIVERED" || j.status === "CUSTOMER_SIGNED" ? "READY_TO_SHIP" : j.status) : (stage as JobStatus);
    await prisma.job.update({ where: { id }, data: { status, deliveredAt, receivedAt, receiver, deliveryNumber, deliveryNote } });
    if (serviceReportId) await prisma.serviceReport.update({ where: { id: serviceReportId }, data: { jobId: id } });
    await logEvent(id, "delivery", null, stage, me.email, [deliveryNumber, receiver, deliveryNote].filter(Boolean).join(" · ") || null);
    await logEvent(id, "status", j.status, status, me.email);
  } catch (e) { return prismaError(e); }
  done();
  revalidatePath("/control-company/services");
  return ok("บันทึกการส่งมอบแล้ว");
}

/** ล้างงานทดลอง: งานที่ยังรอ PO ไม่มีเลข PO และไม่มีเอกสารผูก */
export async function purgeTrialJobs() {
  const me = await controlUser("delete");
  if (!me) return denied("delete");
  const r = await prisma.job.deleteMany({ where: { status: "WAITING_PO", poNumber: null, documents: { none: {} } } });
  await audit("control.job.purge", { actor: { id: me.id, email: me.email }, target: "jobs", detail: { deleted: r.count } });
  done();
  return ok(r.count ? `ลบงานทดลอง ${r.count} รายการแล้ว` : "ไม่มีงานทดลองให้ลบ");
}

/** ผูกเอกสารที่ยังไม่ได้ผูกงาน โดยจับคู่จากลูกค้าและยอดเงินใกล้เคียงมูลค่างาน */
export async function autoLinkDocuments() {
  if (!(await controlUser("edit"))) return denied("edit");
  const jobs = await prisma.job.findMany({ where: { amount: { not: null } }, select: { id: true, customerId: true, amount: true } });
  let linked = 0;
  for (const j of jobs) {
    const amt = Number(j.amount);
    const r = await prisma.document.updateMany({
      where: { jobId: null, customerId: j.customerId, kind: { in: ["TAX_INVOICE", "BILLING", "RECEIPT"] }, subtotal: { gte: amt - 1, lte: amt + 1 } },
      data: { jobId: j.id },
    });
    linked += r.count;
  }
  done();
  return ok(linked ? `ผูกเอกสารกับงานแล้ว ${linked} รายการ` : "ไม่พบเอกสารที่จับคู่กับงานได้");
}
