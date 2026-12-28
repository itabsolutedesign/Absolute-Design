// ใช้ฝั่งเซิร์ฟเวอร์เท่านั้น (นำเข้าเฉพาะจาก server component / server action) — ห้าม import จาก "use client"
import { productImageUrl } from "@/lib/control/product-images";
// (โปรเจกต์ไม่ได้ติดตั้งแพ็กเกจ server-only จึงใช้ข้อตกลงนี้แทน: ไฟล์นี้เข้าถึงฐานข้อมูลโดยตรง)
import type { DocKind, DocStatus, JobStatus, Prisma, WarrantyStatus } from "@/lib/control/db";
import { prisma } from "@/lib/control/db";
import { docStatusLabel } from "@/lib/control/forms";
import { REF_SOURCES, type RefOption } from "@/lib/control/doc-calc";

// ---------------------------------------------------------------- helpers
export const num = (v: Prisma.Decimal | number | null | undefined) => (v == null ? 0 : Number(v));
const TH_MONTH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
/** 25 พ.ย. 2569 */
export const thDate = (d: Date | null | undefined) =>
  d ? `${d.getUTCDate()} ${TH_MONTH[d.getUTCMonth()]} ${d.getUTCFullYear() + 543}` : "";
/** 25/11/2026 */
export const dmy = (d: Date | null | undefined) =>
  d ? `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}` : "";
const iso = (d: Date) => d.toISOString().slice(0, 10);
const monthLabel = (y: number, m: number) => `${TH_MONTH[m]} ${y}`;

export const PAGE_SIZE = 20;
export type Paged<T> = { rows: T[]; total: number; page: number; pages: number };
const pageOf = (p?: string) => Math.max(1, Number(p) || 1);
const pagesOf = (total: number) => Math.max(1, Math.ceil(total / PAGE_SIZE));

// ค่าจาก searchParams เชื่อไม่ได้ (อาจเป็น array / ค่านอกรายการ) — ค่าที่ไม่ถูกต้อง = ไม่กรอง
/** ข้อความค้นหา: string เท่านั้น ตัดความยาว */
const text = (v: unknown, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
/** ค่าที่อยู่ในรายการที่อนุญาตเท่านั้น */
const pick = <T extends string>(v: unknown, allowed: readonly T[]): T | undefined => (allowed as readonly unknown[]).includes(v) ? (v as T) : undefined;
const isId = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,64}$/.test(v);
const DOC_STATUSES: readonly DocStatus[] = ["DRAFT", "PENDING", "AWAITING_APPROVAL", "APPROVED", "RECEIPT_ISSUED", "PAID", "RECEIVED", "ISSUED", "AWAITING_PAYMENT", "REJECTED", "CANCELLED"];
const DOC_SOURCES = ["COMPANY_CONTROL", "FLOWACCOUNT"] as const;
const WARRANTIES: readonly WarrantyStatus[] = ["UNKNOWN", "IN_WARRANTY", "EXPIRED"];

// ---------------------------------------------------------------- labels
export const DOC_STATUS_LABEL: Record<DocStatus, string> = {
  DRAFT: "ฉบับร่าง", PENDING: "รอดำเนินการ", AWAITING_APPROVAL: "รออนุมัติ", APPROVED: "ดำเนินการแล้ว",
  RECEIPT_ISSUED: "เปิดใบเสร็จแล้ว", PAID: "ชำระเงินแล้ว", RECEIVED: "รับสินค้าแล้ว", ISSUED: "ออกแล้ว", CANCELLED: "ยกเลิก",
  AWAITING_PAYMENT: "รอชำระเงิน", REJECTED: "ไม่อนุมัติ",
};
export const docTone = (s: DocStatus): "green" | "gray" | "amber" =>
  s === "PENDING" || s === "AWAITING_PAYMENT" ? "amber" : s === "AWAITING_APPROVAL" || s === "DRAFT" || s === "CANCELLED" || s === "REJECTED" ? "gray" : "green";

export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  WAITING_PO: "รอ PO", PO_RECEIVED: "ได้รับ PO แล้ว", IN_PROGRESS: "กำลังดำเนินการ",
  DELIVERED: "จัดส่งแล้ว", CUSTOMER_SIGNED: "ลูกค้าเซ็นรับแล้ว", CLOSED: "ปิดงาน",
  APPROVED: "ลูกค้าอนุมัติแล้ว (รอ PO)", ORDERING: "สั่งซื้อของ", WAITING_PARTS: "รอของ", READY_TO_SHIP: "รับสินค้าแล้วรอจัดส่ง",
};
export const WARRANTY_LABEL: Record<WarrantyStatus, string> = {
  UNKNOWN: "ยังไม่ระบุประกัน", IN_WARRANTY: "อยู่ในประกัน", EXPIRED: "หมดประกัน",
};

// ---------------------------------------------------------------- customers
export async function listCustomers(qIn?: string) {
  const q = text(qIn);
  const where: Prisma.CcCustomerWhereInput = q
    ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { code: { contains: q, mode: "insensitive" } }, { taxId: { contains: q } }, { address: { contains: q, mode: "insensitive" } }] }
    : {};
  const rows = await prisma.customer.findMany({ where, orderBy: { code: "asc" } });
  return rows.map((c) => ({ ...c, whtRate: c.whtRate == null ? null : num(c.whtRate) }));
}

export async function customerOptions() {
  return prisma.customer.findMany({
    select: { id: true, code: true, name: true, taxId: true, address: true, pinned: true, whtRate: true },
    orderBy: [{ pinned: "desc" }, { code: "asc" }],
  }).then((xs) => xs.map((c) => ({ ...c, whtRate: c.whtRate == null ? null : num(c.whtRate) })));
}

// ---------------------------------------------------------------- quotations
export async function listQuotations({ q: qIn, page, year, month, status, sort }: { q?: string; page?: string; year?: string; month?: string; status?: string; sort?: string }): Promise<Paged<{
  id: string; number: string; firstLine: string; date: string; customer: string; beforeVat: number; total: number; wht: number; net: number; hasJob: boolean; jobCount: number; srCount: number;
}>> {
  const q = text(qIn);
  const where: Prisma.CcQuotationWhereInput = {
    ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { customer: { name: { contains: q, mode: "insensitive" } } }, { items: { some: { detail: { contains: q, mode: "insensitive" } } } }] } : {}),
    ...(Number(year) ? { yearBE: Number(year) } : {}),
    ...(Number(month) ? { month: Number(month) } : {}),
    ...(status === "nojob" ? { jobs: { none: {} } } : status === "job" ? { jobs: { some: {} } } : {}),
  };
  const orderBy: Prisma.CcQuotationOrderByWithRelationInput[] = sort === "asc"
    ? [{ yearBE: "asc" }, { month: "asc" }, { seq: "asc" }, { revise: "asc" }]
    : sort === "date" ? [{ date: "desc" }, { seq: "desc" }]
    : [{ yearBE: "desc" }, { month: "desc" }, { seq: "desc" }, { revise: "desc" }];
  const p = pageOf(page);
  const [total, rows] = await Promise.all([
    prisma.quotation.count({ where }),
    prisma.quotation.findMany({
      where, orderBy, skip: (p - 1) * PAGE_SIZE, take: PAGE_SIZE,
      include: { customer: { select: { name: true } }, items: { orderBy: { lineNo: "asc" }, take: 1, select: { detail: true } }, _count: { select: { jobs: true, serviceReports: true } } },
    }),
  ]);
  return {
    total, page: p, pages: pagesOf(total),
    rows: rows.map((r) => ({
      id: r.id, number: r.number, firstLine: r.items[0]?.detail ?? "", date: thDate(r.date), customer: r.customer?.name.replace(/ \(สำนักงานใหญ่\)/, "") ?? "—",
      beforeVat: num(r.beforeVat), total: num(r.total), wht: num(r.wht), net: num(r.net), hasJob: r._count.jobs > 0, jobCount: r._count.jobs, srCount: r._count.serviceReports,
    })),
  };
}

export async function getQuotationForEdit(id: string) {
  if (!isId(id)) return null;
  const q = await prisma.quotation.findUnique({ where: { id }, include: { items: { orderBy: { lineNo: "asc" } } } });
  if (!q) return null;
  return {
    id: q.id, number: q.number, date: iso(q.date), yearBE: q.yearBE, month: q.month, seq: q.seq, revise: q.revise, customerId: q.customerId,
    validity: q.validity, paymentTerm: q.paymentTerm, discountType: q.discountType, discountValue: num(q.discountValue), whtRate: num(q.whtRate),
    items: q.items.map((i) => ({ detail: i.detail, workType: i.workType, qty: num(i.qty), unit: i.unit, unitPrice: num(i.unitPrice), unitCost: i.unitCost == null ? null : num(i.unitCost) })),
  };
}
export type QuotationEdit = NonNullable<Awaited<ReturnType<typeof getQuotationForEdit>>>;

/** ลำดับ QT ถัดไปของเดือน */
export async function nextQuotationSeq(yearBE: number, month: number) {
  const last = await prisma.quotation.findFirst({ where: { yearBE, month }, orderBy: { seq: "desc" }, select: { seq: true } });
  return (last?.seq ?? 0) + 1;
}

// ---------------------------------------------------------------- service reports
export async function listServiceReports({ q: qIn, customer: customerIn, warranty: warrantyIn, year }: { q?: string; customer?: string; warranty?: string; year?: string }) {
  const q = text(qIn);
  const customer = isId(customerIn) ? customerIn : undefined;
  const warranty = pick(warrantyIn, WARRANTIES);
  const y = Number(year);
  const where: Prisma.CcServiceReportWhereInput = {
    ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { jobTitle: { contains: q, mode: "insensitive" } }, { serialNo: { contains: q, mode: "insensitive" } }, { problem: { contains: q, mode: "insensitive" } }, { machineName: { contains: q, mode: "insensitive" } }, { machineSerial: { contains: q, mode: "insensitive" } }, { partNo: { contains: q, mode: "insensitive" } }] } : {}),
    ...(customer ? { customerId: customer } : {}),
    ...(warranty ? { warranty } : {}),
    ...(warrantyIn === "SOON" ? { warrantyUntil: { gte: new Date(new Date().toISOString().slice(0, 10)), lte: new Date(Date.now() + 30 * 864e5) } } : {}),
    ...(Number.isInteger(y) && y >= 1990 && y <= 2200 ? { date: { gte: new Date(Date.UTC(y, 0, 1)), lte: new Date(Date.UTC(y, 11, 31)) } } : {}),
  };
  const rows = await prisma.serviceReport.findMany({
    where, orderBy: { number: "desc" },
    include: { customer: { select: { name: true } }, quotation: { select: { number: true } }, files: { select: { id: true, name: true, driveItemId: true } } },
  });
  const groups = new Map<number, typeof rows>();
  for (const r of rows) {
    const yr = r.date.getUTCFullYear();
    groups.set(yr, [...(groups.get(yr) ?? []), r]);
  }
  return [...groups.entries()].sort((a, b) => b[0] - a[0]).map(([yr, items]) => ({
    year: yr,
    items: items.map((s) => ({
      id: s.id, number: s.number, qt: s.quotation?.number ?? "", customer: s.customer.name, date: thDate(s.date),
      job: s.jobTitle, part: s.partNo ?? "", serial: s.serialNo ?? "", problem: s.problem ?? "",
      warranty: WARRANTY_LABEL[s.warranty], wdate: thDate(s.warrantyUntil), files: s.files,
      raw: {
        number: s.number, date: iso(s.date), customerId: s.customerId, quotationId: s.quotationId, jobTitle: s.jobTitle, partNo: s.partNo,
        serialNo: s.serialNo, problem: s.problem, warranty: s.warranty, warrantyUntil: s.warrantyUntil ? iso(s.warrantyUntil) : null,
        mode: s.mode, machineName: s.machineName, machineSerial: s.machineSerial, machineType: s.machineType, location: s.location,
        engineer: s.engineer, durationValue: s.duration ? s.duration.split(" ")[0] : null, durationUnit: s.duration ? s.duration.split(" ").slice(1).join(" ") : null,
        machineStatus: s.machineStatus, serviceType: s.serviceType, caseType: s.caseType, jobId: s.jobId, previousReportId: s.previousReportId,
        work: s.work, recommendation: s.recommendation, warrantyStart: s.warrantyStart ? iso(s.warrantyStart) : null,
        warrantyMonths: s.warrantyMonths == null ? null : String(s.warrantyMonths), warrantyTerms: s.warrantyTerms, printWarranty: s.printWarranty,
      },
      machine: [s.machineName, s.machineSerial].filter(Boolean).join(" · "), mode: s.mode, status: s.machineStatus ?? "",
    })),
  }));
}

export async function getServiceReport(id: string) {
  if (!isId(id)) return null;
  return prisma.serviceReport.findUnique({ where: { id }, include: { customer: true, quotation: { select: { number: true } }, job: { select: { title: true, poNumber: true } }, files: { select: { name: true } } } });
}

// ---------------------------------------------------------------- jobs
export async function listJobs({ q: qIn, view }: { q?: string; view?: string }) {
  const q = text(qIn);
  const where: Prisma.CcJobWhereInput = {
    ...(view === "all" ? {} : view === "closed" ? { status: "CLOSED" } : { status: { not: "CLOSED" } }),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { poNumber: { contains: q, mode: "insensitive" } }, { customer: { name: { contains: q, mode: "insensitive" } } }] } : {}),
  };
  const rows = await prisma.job.findMany({
    where, orderBy: { createdAt: "desc" },
    include: {
      customer: { select: { name: true } }, quotation: { select: { number: true, beforeVat: true } },
      documents: { select: { id: true, kind: true, number: true, date: true, total: true, subtotal: true, status: true }, orderBy: { date: "asc" } },
      events: { orderBy: { at: "desc" }, take: 30 },
      serviceReports: { select: { id: true, number: true } },
    },
  });
  return rows.map((j) => {
    const sumKind = (k: DocKind) => j.documents.filter((x) => x.kind === k && x.status !== "CANCELLED").reduce((s, x) => s + num(x.total), 0);
    const invoiced = sumKind("TAX_INVOICE"), received = sumKind("RECEIPT"), expense = sumKind("EXPENSE") + sumKind("PURCHASE_ORDER");
    const cost = expense + sumKind("RECEIVING") + sumKind("PAYMENT_VOUCHER");
    const income = invoiced || sumKind("CASH_SALE") || num(j.amount);
    const evLabel = (kind: string, v: string | null) => (v == null ? "—" : kind === "status" ? (JOB_STATUS_LABEL[v as JobStatus] ?? v) : kind === "delivery" ? ({ PREPARE: "เตรียมส่ง", DELIVERED: "จัดส่งแล้ว", CUSTOMER_SIGNED: "ลูกค้าเซ็นรับแล้ว" } as Record<string, string>)[v] ?? v : dmy(new Date(v)));
    const checks = [
      { label: "มีใบเสนอราคา", ok: !!j.quotationId },
      { label: "ได้รับ PO", ok: !!j.poNumber },
      { label: "ส่งมอบแล้ว", ok: !!j.deliveredAt },
      { label: "ออกใบกำกับภาษี", ok: invoiced > 0 },
      { label: "รับชำระครบ", ok: invoiced > 0 && received >= invoiced - 0.01 },
    ];
    return {
      id: j.id, title: j.title, customer: j.customer.name, po: j.poNumber ?? "ยังไม่มี PO",
      qt: j.quotation ? `${j.quotation.number} · ${num(j.quotation.beforeVat).toLocaleString("en-US", { minimumFractionDigits: 2 })}` : "—",
      ship: j.shipDate ? dmy(j.shipDate) : "ยังไม่ระบุ", deliver: `ส่งมอบ ${j.deliveredAt ? thDate(j.deliveredAt) : "ไม่ระบุ"}`,
      status: j.status, amount: num(j.amount), invoiced, received, expense, checks,
      cost, margin: income - cost, marginPct: income ? ((income - cost) / income) * 100 : 0,
      delivery: { number: j.deliveryNumber, receivedAt: j.receivedAt ? thDate(j.receivedAt) : null, receiver: j.receiver, note: j.deliveryNote, reports: j.serviceReports.map((r) => r.number) },
      deliveryRaw: {
        stage: j.status === "CUSTOMER_SIGNED" ? "CUSTOMER_SIGNED" : j.status === "DELIVERED" ? "DELIVERED" : "PREPARE",
        deliveryNumber: j.deliveryNumber, deliveredAt: j.deliveredAt ? iso(j.deliveredAt) : null, receivedAt: j.receivedAt ? iso(j.receivedAt) : null,
        receiver: j.receiver, deliveryNote: j.deliveryNote, serviceReportId: j.serviceReports[0]?.id ?? null,
      },
      customerId: j.customerId,
      events: j.events.map((e) => ({
        id: e.id, at: `${dmy(e.at)} ${e.at.toISOString().slice(11, 16)}`,
        kind: e.kind === "status" ? "สถานะ" : e.kind === "ship" ? "กำหนดส่ง" : "ส่งมอบ",
        from: evLabel(e.kind, e.fromValue), to: evLabel(e.kind, e.toValue), note: e.note, by: e.actorEmail,
      })),
      docs: j.documents.map((x) => ({ id: x.id, kind: x.kind, number: x.number, date: dmy(x.date), total: num(x.total), status: docStatusLabel(x.kind, x.status) })),
      raw: {
        title: j.title, customerId: j.customerId, status: j.status, quotationId: j.quotationId, poNumber: j.poNumber,
        poDate: j.poDate ? iso(j.poDate) : null, amount: j.amount == null ? null : num(j.amount),
        shipDate: j.shipDate ? iso(j.shipDate) : null, deliveredAt: j.deliveredAt ? iso(j.deliveredAt) : null,
      },
    };
  });
}

export async function unlinkedDocumentSummary() {
  const g = await prisma.document.groupBy({ by: ["kind"], where: { jobId: null, kind: { in: ["TAX_INVOICE", "BILLING", "RECEIPT", "PURCHASE_ORDER"] } }, _count: true, _sum: { total: true } });
  return g.map((x) => ({ kind: x.kind, count: x._count, total: num(x._sum.total) }));
}

// ---------------------------------------------------------------- products
export async function listProducts({ q: qIn, page, stock, pub }: { q?: string; page?: string; stock?: string; pub?: string }) {
  const q = text(qIn);
  const where: Prisma.CcProductWhereInput = {
    ...(q ? { OR: [{ partNo: { contains: q, mode: "insensitive" } }, { description: { contains: q, mode: "insensitive" } }, { supplier: { name: { contains: q, mode: "insensitive" } } }] } : {}),
    ...(stock === "in" ? { stockQty: { gt: 0 } } : stock === "none" ? { stockQty: null, stockNote: null } : stock === "pending" ? { stockNote: { not: null } } : {}),
    ...(pub === "yes" ? { publishable: true } : pub === "no" ? { publishable: false } : {}),
  };
  const p = pageOf(page);
  const [total, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({ where, orderBy: { partNo: "asc" }, skip: (p - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { supplier: { select: { name: true } }, webProduct: { select: { name: true, slug: true, isActive: true } } } }),
  ]);
  const money = (v: Prisma.Decimal | null) => (v == null ? null : num(v).toLocaleString("en-US", { minimumFractionDigits: 2 }));
  return {
    total, page: p, pages: pagesOf(total),
    rows: rows.map((x) => {
      const stock = x.stockQty != null ? String(x.stockQty) : x.stockNote ?? "ไม่มีรายการสต็อก";
      const ready = x.stockQty != null ? String(Math.max(0, x.stockQty - x.reservedQty)) : x.stockNote ?? "—";
      return {
        id: x.id, part: x.partNo, desc: x.description, stock, reserved: x.reservedQty, ready, cond: x.condition ?? "—",
        cost: money(x.refCost) ? `${money(x.refCost)} THB` : x.refCostNote === "หลายราคา" ? "หลายราคา" : "—",
        supplier: x.supplier ? `${x.supplier.name}${x.refCostNote && x.refCostNote !== "หลายราคา" ? ` · ${x.refCostNote}` : ""}` : "",
        last: money(x.lastQuotedPrice) ?? "—",
        publishable: x.publishable,
        web: x.webProduct, // สินค้าบนเว็บที่ผูกกับ Part No. นี้ (สต็อกบนเว็บ = พร้อมขาย)
        images: x.imageIds.map((m) => productImageUrl(x.id, m)),
        raw: {
          partNo: x.partNo, description: x.description, stockQty: x.stockQty, stockNote: x.stockNote, reservedQty: x.reservedQty,
          condition: x.condition, refCost: x.refCost == null ? null : num(x.refCost), refCostNote: x.refCostNote,
          lastQuotedPrice: x.lastQuotedPrice == null ? null : num(x.lastQuotedPrice), supplierId: x.supplierId,
          publishable: x.publishable ? "yes" : "no",
          image: JSON.stringify(x.imageIds.map((m) => productImageUrl(x.id, m))), // PhotoInput อ่านเป็นรายการ URL
        },
      };
    }),
  };
}

/** ประวัติราคาที่เคยเสนอ (จากรายการในใบเสนอราคาที่ผูกสินค้า หรือมี Part No. ในรายละเอียด) */
export async function productQuoteHistory(productId: string, partNo: string) {
  const rows = await prisma.quotationItem.findMany({
    where: { OR: [{ productId }, { detail: { contains: partNo, mode: "insensitive" } }] },
    include: { quotation: { select: { number: true, date: true, customer: { select: { name: true } } } } },
    orderBy: { quotation: { date: "desc" } }, take: 10,
  });
  return rows.map((r) => ({ id: r.id, qt: r.quotation.number, date: thDate(r.quotation.date), customer: r.quotation.customer?.name ?? "—", qty: num(r.qty), unit: r.unit ?? "", price: num(r.unitPrice) }));
}

export async function listSuppliers(qIn?: string) {
  const q = text(qIn);
  const where: Prisma.CcSupplierWhereInput = q
    ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { code: { contains: q, mode: "insensitive" } }, { taxId: { contains: q } }, { phone: { contains: q } }, { email: { contains: q, mode: "insensitive" } }] }
    : {};
  return prisma.supplier.findMany({ where, orderBy: { code: "asc" }, include: { _count: { select: { documents: true, products: true } } } });
}
export async function supplierOptions() {
  const xs = await prisma.supplier.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true, name: true } });
  return xs.map((x) => ({ value: x.id, label: `${x.code} · ${x.name}` }));
}
export async function customerSelectOptions() {
  const xs = await prisma.customer.findMany({ orderBy: [{ pinned: "desc" }, { code: "asc" }], select: { id: true, code: true, name: true, pinned: true } });
  return xs.map((x) => ({ value: x.id, label: `${x.pinned ? "★ " : ""}${x.code} · ${x.name}` }));
}
export async function quotationSelectOptions() {
  const xs = await prisma.quotation.findMany({ orderBy: [{ yearBE: "desc" }, { month: "desc" }, { seq: "desc" }], take: 300, select: { id: true, number: true, customer: { select: { name: true } } } });
  return xs.map((x) => ({ value: x.id, label: `${x.number} · ${x.customer?.name ?? "—"}` }));
}
/** Service Report สำหรับผูกกับงาน (แยกตามลูกค้า) */
export async function serviceReportOptionsByCustomer() {
  const xs = await prisma.serviceReport.findMany({ orderBy: { date: "desc" }, take: 500, select: { id: true, number: true, jobTitle: true, customerId: true } });
  const m: Record<string, { value: string; label: string }[]> = {};
  for (const x of xs) (m[x.customerId] ??= []).push({ value: x.id, label: `${x.number} · ${x.jobTitle ?? ""}` });
  return m;
}
/** ตัวเลือกงาน / Report สำหรับฟอร์ม Service Report (แสดงชื่อลูกค้าเพื่อให้เลือกให้ตรงลูกค้า) */
export async function serviceLinkOptions() {
  const [jobs, reports] = await Promise.all([
    prisma.job.findMany({ orderBy: { createdAt: "desc" }, take: 300, select: { id: true, title: true, poNumber: true, customer: { select: { name: true } } } }),
    prisma.serviceReport.findMany({ orderBy: { date: "desc" }, take: 300, select: { id: true, number: true, customer: { select: { name: true } } } }),
  ]);
  return {
    jobs: jobs.map((x) => ({ value: x.id, label: `${x.poNumber ?? "ยังไม่มี PO"} · ${x.title} · ${x.customer.name}` })),
    reports: reports.map((x) => ({ value: x.id, label: `${x.number} · ${x.customer.name}` })),
  };
}
/** เอกสารที่เลือกอ้างอิงได้ในใบวางบิล / ใบเสร็จ / ใบสำคัญจ่าย (ยังไม่ยกเลิก · ยังไม่ปิด) */
export async function docRefOptions(kind: DocKind): Promise<RefOption[]> {
  const kinds = REF_SOURCES[kind] as DocKind[] | undefined;
  if (!kinds) return [];
  const open: DocStatus[] = kind === "RECEIPT" ? ["PENDING", "APPROVED", "DRAFT"] : kind === "BILLING" ? ["PENDING", "APPROVED", "RECEIPT_ISSUED", "DRAFT"] : ["PENDING", "APPROVED", "ISSUED", "RECEIVED", "RECEIPT_ISSUED", "AWAITING_PAYMENT", "AWAITING_APPROVAL"];
  const xs = await prisma.document.findMany({
    where: { kind: { in: kinds }, status: { in: open } }, orderBy: [{ date: "desc" }, { number: "desc" }], take: 500,
    select: { id: true, kind: true, number: true, date: true, partyName: true, customerId: true, supplierId: true, subtotal: true, vat: true, total: true, whtAmount: true },
  });
  return xs.map((x) => ({
    id: x.id, label: `${x.number} · ${dmy(x.date)} · ${x.partyName}`, partyId: x.customerId ?? x.supplierId,
    subtotal: num(x.subtotal), vat: num(x.vat), total: num(x.total), wht: num(x.whtAmount),
  }));
}
export async function jobSelectOptions() {
  const xs = await prisma.job.findMany({ orderBy: { createdAt: "desc" }, take: 300, select: { id: true, title: true, poNumber: true } });
  return xs.map((x) => ({ value: x.id, label: `${x.poNumber ?? "ยังไม่มี PO"} · ${x.title}` }));
}

// ---------------------------------------------------------------- documents
export async function listDocuments(kind: DocKind, { q: qIn, page, status: statusIn, source: sourceIn, from, to }: { q?: string; page?: string; status?: string; source?: string; from?: string; to?: string }) {
  const q = text(qIn);
  const status = pick(statusIn, DOC_STATUSES);
  const source = pick(sourceIn, DOC_SOURCES);
  const dateOk = (v?: string) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime());
  const where: Prisma.CcDocumentWhereInput = {
    kind,
    ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { partyName: { contains: q, mode: "insensitive" } }, { refs: { contains: q, mode: "insensitive" } }] } : {}),
    ...(status ? { status } : {}),
    ...(source ? { source } : {}),
    ...(dateOk(from) || dateOk(to) ? { date: { ...(dateOk(from) ? { gte: new Date(`${from}T00:00:00Z`) } : {}), ...(dateOk(to) ? { lte: new Date(`${to}T00:00:00Z`) } : {}) } } : {}),
  };
  const p = pageOf(page);
  const isWht = kind === "WHT";
  const [total, sum, rows] = await Promise.all([
    prisma.document.count({ where }),
    prisma.document.aggregate({ where, _sum: { total: true, whtAmount: true } }),
    prisma.document.findMany({
      where, orderBy: [{ date: "desc" }, { number: "desc" }], skip: (p - 1) * PAGE_SIZE, take: PAGE_SIZE,
      include: { whtLines: { orderBy: { lineNo: "asc" } }, items: { orderBy: { lineNo: "asc" } } },
    }),
  ]);
  return {
    // หัก ณ ที่จ่าย: ยอดในรายการ = ภาษีที่หัก (ตามต้นแบบ)
    total, page: p, pages: pagesOf(total), sum: num(isWht ? sum._sum.whtAmount : sum._sum.total),
    rows: rows.map((r) => {
      // เอกสารหัก ณ ที่จ่ายเก่าที่ยังไม่มีรายการเงินได้ → เปิดแก้ไขพร้อมแถวเดียวจากยอดเดิม (ให้กรอกประเภทเงินได้)
      const whtLines = r.whtLines.length
        ? r.whtLines.map((l) => ({ incomeType: l.incomeType, amount: num(l.amount), rate: num(l.rate) }))
        : [{ incomeType: "", amount: num(r.subtotal), rate: num(r.whtRate) || 3 }];
      // รายการสินค้า/บริการ: เอกสารเก่าที่ยังไม่มีรายการ → แถวเดียวจากยอดเดิม
      const refIds = r.items.map((i) => i.refDocumentId).filter((x): x is string => !!x);
      const items = {
        mode: refIds.length ? "refs" : "items",
        priceMode: num(r.vat) === 0 && num(r.subtotal) > 0 ? "NONE" : r.priceMode,
        discountType: r.discountType, discountValue: num(r.discountValue), whtRate: num(r.whtRate), whtBase: r.whtBase == null ? null : num(r.whtBase),
        lines: r.items.length && !refIds.length
          ? r.items.map((i) => ({ description: i.description, qty: num(i.qty), unit: i.unit ?? "", unitPrice: num(i.unitPrice) }))
          : refIds.length ? [] : [{ description: (r.note ?? "").split("\n")[0].slice(0, 200) || "รายการ", qty: 1, unit: "", unitPrice: num(r.subtotal) }],
        refIds,
      };
      return {
        id: r.id, date: dmy(r.date), no: r.number, refs: r.refs ?? undefined, party: r.partyName,
        due: isWht ? r.whtForm ?? "—" : kind === "EXPENSE" ? r.category ?? "—" : dmy(r.dueDate) || "—",
        total: num(isWht ? r.whtAmount : r.total), wht: isWht ? 0 : num(r.whtAmount),
        status: r.status, statusLabel: docStatusLabel(kind, r.status), tone: docTone(r.status), source: r.source,
        raw: {
          number: r.number, date: iso(r.date), dueDate: r.dueDate ? iso(r.dueDate) : null, category: r.category, partyId: r.customerId ?? r.supplierId,
          status: r.status, subtotal: num(r.subtotal), vatRate: num(r.subtotal) ? String(Math.round((num(r.vat) / num(r.subtotal)) * 100)) : "7",
          whtRate: String(num(r.whtRate)), whtForm: r.whtForm ?? (isWht ? "ภ.ง.ด.3" : null), whtLines: isWht ? JSON.stringify(whtLines) : null,
          jobId: r.jobId, refs: r.refs, description: r.note,
          items: isWht ? null : JSON.stringify(items),
          paidAt: r.paidAt ? iso(r.paidAt) : null, paidAmount: r.paidAmount == null ? null : num(r.paidAmount), payChannel: r.payChannel,
        },
      };
    }),
  };
}

export async function listJournal(book: "GENERAL" | "PURCHASE" | "SALES" | "PAYMENT" | "RECEIPT" | null, qIn?: string) {
  const q = text(qIn);
  const rows = await prisma.journalEntry.findMany({
    where: { ...(book && book !== "GENERAL" ? { book } : {}), ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { description: { contains: q, mode: "insensitive" } }, { reference: { contains: q, mode: "insensitive" } }, { lines: { some: { accountCode: { contains: q } } } }] } : {}) },
    orderBy: [{ date: "desc" }, { number: "desc" }], take: 200, include: { lines: true },
  });
  return rows.map((r) => ({
    id: r.id, date: dmy(r.date), number: r.number, description: r.description, reference: r.reference ?? "", amount: num(r.amount), status: r.status ?? "",
    lines: r.lines.map((l) => ({ id: l.id, code: l.accountCode, name: l.accountName, debit: num(l.debit), credit: num(l.credit) })),
  }));
}

/** ยอดรวมตามผังบัญชี (บัญชีแยกประเภท / งบทดลอง / งบการเงิน) */
export async function accountBalances() {
  const g = await prisma.journalLine.groupBy({ by: ["accountCode", "accountName"], _sum: { debit: true, credit: true }, orderBy: { accountCode: "asc" } });
  const byCode = new Map<string, { code: string; name: string; debit: number; credit: number }>();
  for (const x of g) {
    const cur = byCode.get(x.accountCode) ?? { code: x.accountCode, name: x.accountName, debit: 0, credit: 0 };
    cur.debit += num(x._sum.debit); cur.credit += num(x._sum.credit);
    if (x.accountCode.startsWith("5") && cur.name !== x.accountName) cur.name = "ค่าใช้จ่ายดำเนินงาน";
    byCode.set(x.accountCode, cur);
  }
  return [...byCode.values()];
}

/** รายงานภาษีขาย / ภาษีซื้อ */
/** เอกสารหัก ณ ที่จ่าย 1 ใบ + ผู้ถูกหัก (หน้าพิมพ์หนังสือรับรอง 50 ทวิ) */
export async function getWhtDocument(id: string) {
  if (!/^[\w-]{1,64}$/.test(id)) return null;
  const d = await prisma.document.findFirst({
    where: { id, kind: "WHT" },
    include: { supplier: { select: { name: true, taxId: true, address: true } }, whtLines: { orderBy: { lineNo: "asc" } } },
  });
  if (!d) return null;
  const lines = d.whtLines.length
    ? d.whtLines.map((l) => ({ incomeType: l.incomeType, amount: num(l.amount), rate: num(l.rate), tax: num(l.tax) }))
    : [{ incomeType: "—", amount: num(d.subtotal), rate: num(d.whtRate), tax: num(d.whtAmount) }];
  return {
    id: d.id, number: d.number, date: d.date, status: d.status, form: d.whtForm ?? "ภ.ง.ด.3", note: d.note, refs: d.refs,
    payee: { name: d.supplier?.name ?? d.partyName, taxId: d.supplier?.taxId ?? null, address: d.supplier?.address ?? null },
    lines, amount: r2n(lines.reduce((s, l) => s + l.amount, 0)), tax: r2n(lines.reduce((s, l) => s + l.tax, 0)),
  };
}
const r2n = (x: number) => Math.round(x * 100) / 100;

/** รายงานหัก ณ ที่จ่ายรายเดือน (เตรียมยื่น ภ.ง.ด.3 / 53 ฯลฯ) — month = "YYYY-MM" */
export async function whtReport(month: string) {
  const [y, m] = month.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1)), end = new Date(Date.UTC(y, m, 0));
  const docs = await prisma.document.findMany({
    where: { kind: "WHT", status: { not: "CANCELLED" }, date: { gte: start, lte: end } },
    orderBy: [{ date: "asc" }, { number: "asc" }],
    include: { supplier: { select: { taxId: true } }, whtLines: { orderBy: { lineNo: "asc" } } },
  });
  const rows = docs.map((d) => ({
    id: d.id, date: dmy(d.date), number: d.number, party: d.partyName, taxId: d.supplier?.taxId ?? "", form: d.whtForm ?? "—",
    income: d.whtLines.map((l) => l.incomeType).join(", ") || "—",
    rate: d.whtLines.length ? [...new Set(d.whtLines.map((l) => num(l.rate)))].join(", ") : String(num(d.whtRate)),
    amount: num(d.subtotal), tax: num(d.whtAmount), status: d.status,
  }));
  const byForm = new Map<string, { form: string; count: number; amount: number; tax: number }>();
  for (const r of rows) {
    const g = byForm.get(r.form) ?? { form: r.form, count: 0, amount: 0, tax: 0 };
    g.count++; g.amount = r2n(g.amount + r.amount); g.tax = r2n(g.tax + r.tax);
    byForm.set(r.form, g);
  }
  return { rows, summary: [...byForm.values()].sort((a, b) => a.form.localeCompare(b.form, "th")) };
}

export async function vatReport(type: "sales" | "purchase") {
  const rows = await prisma.document.findMany({
    where: type === "sales" ? { kind: "TAX_INVOICE", status: { not: "CANCELLED" } } : { kind: { in: ["EXPENSE", "RECEIVING"] }, status: { not: "CANCELLED" }, vat: { gt: 0 } },
    orderBy: { date: "desc" }, take: 300,
  });
  return rows.map((r) => ({ id: r.id, date: dmy(r.date), number: r.number, party: r.partyName, base: num(r.subtotal), vat: num(r.vat) }));
}

// ---------------------------------------------------------------- overview
export const PERIODS = [
  { value: "1", label: "เดือนปัจจุบัน" }, { value: "prev", label: "เดือนก่อน" }, { value: "2", label: "2 เดือน" },
  { value: "3", label: "3 เดือน" }, { value: "6", label: "6 เดือน" }, { value: "12", label: "1 ปี" },
  { value: "ytd", label: "ปีปัจจุบัน" }, { value: "lastyear", label: "ปีก่อน" },
];

type Range = { start: Date; end: Date; months: { y: number; m: number; start: Date; end: Date }[]; label: string };
function rangeOf(period: string, now: Date): Range {
  const Y = now.getUTCFullYear(), M = now.getUTCMonth();
  let sy = Y, sm = M, ey = Y, em = M;
  if (period === "prev") { sm = em = M - 1; }
  else if (period === "ytd") { sm = 0; em = 11; }
  else if (period === "lastyear") { sy = ey = Y - 1; sm = 0; em = 11; }
  else { const n = Math.max(1, Math.min(12, Number(period) || 3)); sm = M - (n - 1); }
  const start = new Date(Date.UTC(sy, sm, 1)), end = new Date(Date.UTC(ey, em + 1, 0));
  const months: Range["months"] = [];
  for (let d = new Date(start); d <= end; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    months.push({ y: d.getUTCFullYear(), m: d.getUTCMonth(), start: new Date(d), end: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)) });
  }
  return { start, end, months, label: `${iso(start)} – ${iso(end)}` };
}
const sumBy = async (where: Prisma.CcDocumentWhereInput) => num((await prisma.document.aggregate({ where, _sum: { total: true } }))._sum.total);

export type OverviewPeriods = { sales?: string; collect?: string; expense?: string; pay?: string; trend?: string; recv?: string; payable?: string };

export async function getOverview(p: OverviewPeriods = {}, now = new Date()) {
  const r = {
    sales: rangeOf(p.sales ?? "3", now), collect: rangeOf(p.collect ?? "3", now), expense: rangeOf(p.expense ?? "3", now),
    pay: rangeOf(p.pay ?? "3", now), trend: rangeOf(p.trend ?? "ytd", now), recv: rangeOf(p.recv ?? "12", now), payable: rangeOf(p.payable ?? "12", now),
  };
  const within = (x: Range) => ({ gte: x.start, lte: x.end });

  // ยอดขายตามสินค้า (จากรายการในใบกำกับภาษี)
  const lines = await prisma.documentItem.groupBy({
    by: ["description"], where: { document: { kind: "TAX_INVOICE", status: { not: "CANCELLED" }, date: within(r.sales) } },
    _sum: { amount: true }, orderBy: { _sum: { amount: "desc" } },
  });
  const top = lines.slice(0, 9).map((l) => [l.description, num(l._sum.amount)] as [string, number]);
  const rest = lines.slice(9).reduce((s, l) => s + num(l._sum.amount), 0);
  const salesItems = rest > 0 ? [...top, ["อื่นๆ", rest] as [string, number]] : top;

  // ค่าใช้จ่ายตามหมวด
  const cats = await prisma.document.groupBy({
    by: ["category"], where: { kind: "EXPENSE", status: { not: "CANCELLED" }, date: within(r.expense) },
    _sum: { total: true }, orderBy: { _sum: { total: "desc" } },
  });
  const catTop = cats.slice(0, 5).map((c) => [c.category ?? "ไม่ระบุ", num(c._sum.total)] as [string, number]);
  const catRest = cats.slice(5).reduce((s, c) => s + num(c._sum.total), 0);
  const expenseItems = catRest > 0 ? [...catTop, ["อื่นๆ", catRest] as [string, number]] : catTop;

  const monthly = (x: Range, a: Prisma.CcDocumentWhereInput, b: Prisma.CcDocumentWhereInput) => Promise.all(x.months.map(async (mo) => {
    const d = { gte: mo.start, lte: mo.end };
    const [va, vb] = await Promise.all([sumBy({ ...a, date: d }), sumBy({ ...b, date: d })]);
    return { m: monthLabel(mo.y, mo.m), a: va, b: vb };
  }));
  const [collect, pay, trend] = await Promise.all([
    monthly(r.collect, { kind: "RECEIPT", status: "PAID" }, { kind: "TAX_INVOICE", status: { not: "CANCELLED" } }),
    monthly(r.pay, { kind: "EXPENSE", status: "PAID" }, { kind: "EXPENSE", status: { not: "CANCELLED" } }),
    monthly(r.trend, { kind: "TAX_INVOICE", status: { not: "CANCELLED" } }, { kind: "EXPENSE", status: { not: "CANCELLED" } }),
  ]);
  const tot = (xs: { a: number; b: number }[], k: "a" | "b") => xs.reduce((s, x) => s + x[k], 0);

  // ค้างรับ / ค้างจ่าย
  const [recv, payable] = await Promise.all([
    prisma.document.findMany({ where: { kind: "TAX_INVOICE", status: { in: ["PENDING", "APPROVED"] }, date: within(r.recv) }, orderBy: { date: "desc" } }),
    prisma.document.findMany({ where: { kind: "EXPENSE", status: { in: ["PENDING", "AWAITING_PAYMENT"] }, date: within(r.payable) }, orderBy: { date: "desc" } }),
  ]);
  const due = (xs: typeof recv) => xs.slice(0, 4).map((x) => [x.partyName, x.number, num(x.total), x.dueDate ? dmy(x.dueDate) : "—"] as [string, string, number, string]);

  return {
    asOf: dmy(now),
    salesByProduct: { range: r.sales.label, total: salesItems.reduce((s, x) => s + x[1], 0), items: salesItems },
    collection: { range: r.collect.label, collected: tot(collect, "a"), total: tot(collect, "b"), months: collect.map((x) => ({ m: x.m, collected: x.a, total: x.b })) },
    expenseByCat: { range: r.expense.label, total: expenseItems.reduce((s, x) => s + x[1], 0), items: expenseItems },
    payment: { range: r.pay.label, paid: tot(pay, "a"), total: tot(pay, "b"), months: pay.map((x) => ({ m: x.m, paid: x.a, total: x.b })) },
    incomeExpense: { range: r.trend.label, income: tot(trend, "a"), expense: tot(trend, "b"), months: trend.map((x) => [x.m, x.a, x.b] as [string, number, number]) },
    receivable: { range: r.recv.label, total: recv.reduce((s, x) => s + num(x.total), 0), rows: due(recv), count: recv.length },
    payable: { range: r.payable.label, total: payable.reduce((s, x) => s + num(x.total), 0), rows: due(payable), count: payable.length },
  };
}
