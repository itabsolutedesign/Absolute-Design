"use server";
import { controlUser } from "@/lib/control/session";
import type { DocKind } from "@/lib/control/db";
import { prisma } from "@/lib/control/db";
import { customerFolder } from "@/lib/control/graph";
import { JOB_STATUS_LABEL, WARRANTY_LABEL, docTone, num } from "@/lib/control/queries";
import { docStatusLabel } from "@/lib/control/forms";

const KIND_LABEL: Record<DocKind, string> = {
  BILLING: "ใบวางบิล", TAX_INVOICE: "ใบกำกับภาษี", RECEIPT: "ใบเสร็จรับเงิน", CASH_SALE: "ขายเงินสด", CREDIT_NOTE: "ใบลดหนี้",
  DEBIT_NOTE: "ใบเพิ่มหนี้", PURCHASE_ORDER: "ใบสั่งซื้อ", RECEIVING: "ใบรับสินค้า", EXPENSE: "ค่าใช้จ่าย", WHT: "หัก ณ ที่จ่าย", PAYMENT_VOUCHER: "ใบสำคัญจ่าย",
};
/** ชนิดเอกสาร → หน้าเอกสารในระบบ */
const KIND_PATH: Record<DocKind, string> = {
  BILLING: "sales/billing", TAX_INVOICE: "sales/tax-invoice", RECEIPT: "sales/receipt", CASH_SALE: "sales/cash-sale",
  CREDIT_NOTE: "sales/credit-note", DEBIT_NOTE: "sales/debit-note", PURCHASE_ORDER: "buy/po", RECEIVING: "buy/receiving",
  EXPENSE: "expenses/expenses", WHT: "expenses/wht", PAYMENT_VOUCHER: "expenses/payment-voucher",
};
const QT_STATUS: Record<string, string> = { DRAFT: "ฉบับร่าง", SENT: "ส่งแล้ว", ACCEPTED: "ลูกค้าตอบรับ", REJECTED: "ไม่ผ่าน", CANCELLED: "ยกเลิก" };
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const LIMIT = 50;

/** ข้อมูลลูกค้าแบบละเอียด: ตัวเลขสรุป + ใบเสนอราคา งาน Service Report และเอกสารทั้งหมดที่ผูกกับลูกค้า */
export async function getCustomerDetail(id: string) {
  // ไม่มีสิทธิ์ / id ผิดรูปแบบ → null (หน้าจอแสดง "ไม่พบข้อมูล") — ไม่ throw เพราะไม่มี error boundary รับ error ของ action
  if (!(await controlUser("view"))) return null;
  if (typeof id !== "string" || !/^[\w-]{1,64}$/.test(id)) return null;
  const c = await prisma.customer.findUnique({ where: { id } });
  if (!c) return null;
  const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
  const live = { customerId: id, status: { not: "CANCELLED" as const } };

  const logo = c.logoDriveItemId ? await prisma.file.findUnique({ where: { driveItemId: c.logoDriveItemId }, select: { name: true } }) : null;
  const [qtCount, qtSum, qts, jobCount, jobs, srCount, srs, docCount, docs, sales, received, outstanding, overdue, lastQt, lastDoc] = await Promise.all([
    prisma.quotation.count({ where: { customerId: id } }),
    prisma.quotation.aggregate({ where: { customerId: id, status: { not: "CANCELLED" } }, _sum: { total: true } }),
    prisma.quotation.findMany({
      where: { customerId: id }, orderBy: [{ date: "desc" }, { seq: "desc" }], take: LIMIT,
      select: { id: true, number: true, date: true, total: true, net: true, status: true, items: { select: { detail: true }, orderBy: { lineNo: "asc" }, take: 1 }, _count: { select: { jobs: true } } },
    }),
    prisma.job.count({ where: { customerId: id } }),
    prisma.job.findMany({
      where: { customerId: id }, orderBy: { createdAt: "desc" }, take: LIMIT,
      select: { id: true, title: true, poNumber: true, poDate: true, shipDate: true, deliveredAt: true, amount: true, status: true, quotation: { select: { number: true } }, _count: { select: { documents: true } } },
    }),
    prisma.serviceReport.count({ where: { customerId: id } }),
    prisma.serviceReport.findMany({
      where: { customerId: id }, orderBy: { date: "desc" }, take: LIMIT,
      select: { id: true, number: true, date: true, jobTitle: true, partNo: true, serialNo: true, warranty: true, warrantyUntil: true, _count: { select: { files: true } } },
    }),
    prisma.document.count({ where: { customerId: id } }),
    prisma.document.findMany({
      where: { customerId: id }, orderBy: [{ date: "desc" }, { number: "desc" }], take: LIMIT,
      select: { id: true, kind: true, number: true, date: true, dueDate: true, total: true, status: true, paidAt: true, refs: true },
    }),
    prisma.document.aggregate({ where: { ...live, kind: { in: ["TAX_INVOICE", "CASH_SALE"] } }, _sum: { total: true } }),
    prisma.document.aggregate({ where: { customerId: id, kind: "RECEIPT", status: "PAID" }, _sum: { total: true } }),
    prisma.document.aggregate({ where: { customerId: id, kind: "TAX_INVOICE", status: { in: ["PENDING", "APPROVED"] } }, _sum: { total: true }, _count: true }),
    prisma.document.aggregate({ where: { customerId: id, kind: "TAX_INVOICE", status: { in: ["PENDING", "APPROVED"] }, dueDate: { lt: today } }, _sum: { total: true }, _count: true }),
    prisma.quotation.findFirst({ where: { customerId: id }, orderBy: { date: "desc" }, select: { date: true } }),
    prisma.document.findFirst({ where: { customerId: id }, orderBy: { date: "desc" }, select: { date: true } }),
  ]);

  const lastActivity = [lastQt?.date, lastDoc?.date, srs[0]?.date].filter(Boolean).sort((a, b) => +b! - +a!)[0] ?? null;
  const openJobs = jobs.filter((j) => j.status !== "CLOSED").length;

  return {
    meta: {
      createdAt: iso(c.createdAt), updatedAt: iso(c.updatedAt), lastActivity: iso(lastActivity),
      logoFile: c.logoDriveItemId ? `${await customerFolder()}/${logo?.name ?? "(ไม่พบชื่อไฟล์)"}` : c.logoUrl ? "ลิงก์ภายนอก" : null,
    },
    stats: {
      quotations: qtCount, quotationTotal: num(qtSum._sum.total),
      jobs: jobCount, openJobs, serviceReports: srCount, documents: docCount,
      sales: num(sales._sum.total), received: num(received._sum.total),
      outstanding: num(outstanding._sum.total), outstandingCount: outstanding._count,
      overdue: num(overdue._sum.total), overdueCount: overdue._count,
    },
    quotations: qts.map((q) => ({
      id: q.id, number: q.number, date: iso(q.date)!, firstLine: (q.items[0]?.detail ?? "").replace(/\*\*/g, "").split("\n")[0], total: num(q.total), net: num(q.net),
      status: QT_STATUS[q.status] ?? q.status, hasJob: q._count.jobs > 0,
    })),
    jobs: jobs.map((j) => ({
      id: j.id, title: j.title, poNumber: j.poNumber, poDate: iso(j.poDate), shipDate: iso(j.shipDate), deliveredAt: iso(j.deliveredAt),
      amount: j.amount == null ? null : num(j.amount), status: JOB_STATUS_LABEL[j.status], closed: j.status === "CLOSED",
      quotation: j.quotation?.number ?? null, docs: j._count.documents,
    })),
    serviceReports: srs.map((s) => ({
      id: s.id, number: s.number, date: iso(s.date)!, jobTitle: s.jobTitle, partNo: s.partNo, serialNo: s.serialNo,
      warranty: WARRANTY_LABEL[s.warranty], warrantyUntil: iso(s.warrantyUntil), files: s._count.files,
    })),
    documents: docs.map((d) => ({
      id: d.id, kind: KIND_LABEL[d.kind], href: `/control-company/docs/${KIND_PATH[d.kind]}?q=${encodeURIComponent(d.number)}`,
      number: d.number, date: iso(d.date)!, dueDate: iso(d.dueDate), paidAt: iso(d.paidAt), total: num(d.total),
      status: docStatusLabel(d.kind, d.status), tone: docTone(d.status),
      overdue: d.kind === "TAX_INVOICE" && (d.status === "PENDING" || d.status === "APPROVED") && !!d.dueDate && d.dueDate < today, refs: d.refs,
    })),
    limit: LIMIT,
  };
}
export type CustomerDetail = NonNullable<Awaited<ReturnType<typeof getCustomerDetail>>>;
