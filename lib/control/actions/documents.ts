"use server";
import { controlUser, deniedMessage } from "@/lib/control/session";
import { revalidatePath } from "next/cache";
import type { ControlDb, DocKind, DocStatus } from "@/lib/control/db";
import { prisma } from "@/lib/control/db";
import { DOC_STATUS_OPTIONS, EXPENSE_CATEGORIES, WHT_FORMS } from "@/lib/control/forms";
import { UserFacingError } from "@/lib/control/errors";
import { audit } from "@/lib/audit";
import { MAX_AMOUNT, VAT_RATES, WHT_RATES, ValidationError, dateOf, field, idOf, numberOf, oneOf, optDate, optId, optText } from "@/lib/control/validate";
import { r2, fail, ok, prismaError } from "./util";

const PREFIX: Record<DocKind, string> = {
  BILLING: "BL", TAX_INVOICE: "INV", RECEIPT: "RE", CASH_SALE: "CS", CREDIT_NOTE: "CN", DEBIT_NOTE: "DN",
  PURCHASE_ORDER: "PO", RECEIVING: "RI", EXPENSE: "EXP", WHT: "WT", PAYMENT_VOUCHER: "PV",
};
const SALES: DocKind[] = ["BILLING", "TAX_INVOICE", "RECEIPT", "CASH_SALE", "CREDIT_NOTE", "DEBIT_NOTE"];
const BUY: DocKind[] = ["PURCHASE_ORDER", "RECEIVING"];
const STATUSES: DocStatus[] = ["DRAFT", "PENDING", "AWAITING_APPROVAL", "APPROVED", "RECEIPT_ISSUED", "PAID", "RECEIVED", "ISSUED", "CANCELLED"];
const refresh = () => { revalidatePath("/control-company/docs", "layout"); revalidatePath("/control-company/overview"); revalidatePath("/control-company/jobs"); };

const isKind = (k: unknown): k is DocKind => typeof k === "string" && Object.hasOwn(PREFIX, k);
const sectionOf = (kind: DocKind) => (SALES.includes(kind) ? "sales" : BUY.includes(kind) ? "buy" : "expenses");
/** สถานะที่เลือกได้ในหมวดเอกสารนั้น (ตรงกับตัวเลือกบนหน้าจอ) */
const statusesFor = (kind: DocKind) => DOC_STATUS_OPTIONS[kind === "WHT" ? "wht" : sectionOf(kind)].map((o) => o.value as DocStatus);

type WhtLineIn = { incomeType: string; amount: number; rate: number; tax: number };
/** รายการเงินได้ของเอกสารหัก ณ ที่จ่าย (JSON จากฟอร์ม) → ตรวจ + คำนวณภาษีใหม่ฝั่งเซิร์ฟเวอร์ */
function parseWhtLines(raw: string | null | undefined): WhtLineIn[] {
  let xs: unknown;
  try {
    xs = JSON.parse(raw || "[]");
  } catch {
    throw new ValidationError("รายการเงินได้ไม่ถูกต้อง");
  }
  if (!Array.isArray(xs)) throw new ValidationError("รายการเงินได้ไม่ถูกต้อง");
  const lines = xs
    .map((x, i) => {
      const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
      const incomeType = optText(o.incomeType, `ประเภทเงินได้ แถว ${i + 1} `, 200);
      const amountRaw = String(o.amount ?? "").trim();
      if (!incomeType && !amountRaw) return null; // แถวว่าง → ข้าม
      if (!incomeType) throw new ValidationError(`ระบุประเภทเงินได้ แถว ${i + 1}`);
      const amount = r2(numberOf(amountRaw, `จำนวนเงินที่จ่าย แถว ${i + 1} `, { max: MAX_AMOUNT }));
      const rate = r2(numberOf(String(o.rate ?? "").trim(), `อัตราภาษี แถว ${i + 1} `, { max: 100 }));
      return { incomeType, amount, rate, tax: r2((amount * rate) / 100) };
    })
    .filter((x): x is WhtLineIn => x !== null);
  if (!lines.length) throw new ValidationError("ระบุประเภทเงินได้อย่างน้อย 1 รายการ");
  if (lines.length > 20) throw new ValidationError("รายการเงินได้ได้สูงสุด 20 รายการ");
  return lines;
}

async function nextNumber(kind: DocKind, date: Date, db: Pick<ControlDb, "document"> = prisma) {
  const prefix = `${PREFIX[kind]}${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  const last = await db.document.findFirst({ where: { number: { startsWith: prefix } }, orderBy: { number: "desc" }, select: { number: true } });
  const seq = last ? Number(last.number.slice(prefix.length)) + 1 : 1;
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

const today = () => new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
const userError = (e: unknown) => (e instanceof UserFacingError ? fail(e.message) : null);
const denied = (a: "view" | "create" | "edit" | "delete") => fail(deniedMessage(a));

/** สถานะของใบกำกับภาษีที่ออกใบเสร็จแล้ว — เปลี่ยนออกจากสถานะนี้ได้เมื่อยกเลิกใบเสร็จที่อ้างถึงก่อนเท่านั้น */
const RECEIPT_LOCKED: DocStatus[] = ["RECEIPT_ISSUED", "PAID"];
const RECEIPT_LOCK_MSG = "ใบกำกับภาษีนี้ออกใบเสร็จแล้ว — เปลี่ยนสถานะหรือเลขที่ไม่ได้ ต้องยกเลิกใบเสร็จรับเงินที่อ้างถึงใบนี้ก่อน (ตั้งสถานะใบเสร็จเป็น \"ยกเลิก\")";

/** ใบเสร็จรับเงิน (ที่ยังไม่ยกเลิก) ที่อ้างถึงใบกำกับภาษีเลขนี้ — issueReceipt เก็บ refs = เลขใบกำกับภาษี */
function liveReceiptCount(invoiceNumber: string, db: Pick<ControlDb, "document"> = prisma) {
  // ตรงทั้งคำ (refs = เลขที่ หรือเป็นหนึ่งในรายการที่คั่นด้วย " / ") — ไม่ใช้ contains เพราะ INV-1 จะไปตรงกับ INV-10
  return db.document.count({
    where: {
      kind: "RECEIPT",
      status: { not: "CANCELLED" },
      OR: [
        { refs: invoiceNumber },
        { refs: { startsWith: `${invoiceNumber} / ` } },
        { refs: { endsWith: ` / ${invoiceNumber}` } },
        { refs: { contains: ` / ${invoiceNumber} / ` } },
      ],
    },
  });
}

export async function saveDocument(kind: DocKind, fd: FormData) {
  // ตรวจสิทธิ์ก่อนตรวจข้อมูล (id ผิดรูปแบบ → ถือเป็นการแก้ไข แล้วไปตกที่การตรวจ id ด้านล่าง)
  const rawId = field(fd, "id");
  const level = rawId ? "edit" : "create";
  if (!(await controlUser(level))) return denied(level);
  let id: string | null;
  try { id = optId(rawId); } catch (e) { return userError(e) ?? fail("ไม่พบเอกสารนี้"); }
  if (!isKind(kind)) return fail("ชนิดเอกสารไม่ถูกต้อง");
  const isSales = SALES.includes(kind);

  let input;
  try {
    const dateRaw = field(fd, "date")?.trim();
    if (!dateRaw) return fail("กรุณาเลือกวันที่");
    const date = dateOf(dateRaw, "วันที่");
    const partyId = optId(field(fd, "partyId"), isSales ? "ลูกค้า" : "ผู้จำหน่าย / ผู้รับเงิน");
    if (!partyId) return fail(isSales ? "กรุณาเลือกลูกค้า" : "กรุณาเลือกผู้จำหน่าย / ผู้รับเงิน");
    // หัก ณ ที่จ่าย: ยอด = รวมจำนวนเงินที่จ่ายของทุกรายการ ไม่มี VAT
    const whtLines = kind === "WHT" ? parseWhtLines(field(fd, "whtLines")) : [];
    const subtotalRaw = field(fd, "subtotal");
    if (kind !== "WHT" && !subtotalRaw?.trim()) return fail("ยอดก่อน VAT ต้องเป็นตัวเลขไม่ติดลบ");
    input = {
      date,
      partyId,
      whtLines,
      whtForm: kind === "WHT" ? oneOf(field(fd, "whtForm")?.trim(), WHT_FORMS, "แบบ ภ.ง.ด.") : null,
      whtRate: kind === "WHT" ? 0 : oneOf(Number(field(fd, "whtRate")?.trim() || "0"), WHT_RATES, "อัตราหัก ณ ที่จ่าย"),
      status: field(fd, "status")?.trim() ?? "",
      subtotal: kind === "WHT" ? r2(whtLines.reduce((s, l) => s + l.amount, 0)) : r2(numberOf(subtotalRaw, "ยอดก่อน VAT", { max: MAX_AMOUNT })),
      vatRate: kind === "WHT" ? 0 : oneOf(Number(field(fd, "vatRate")?.trim() || "7"), VAT_RATES, "อัตรา VAT"),
      dueDate: kind === "WHT" ? null : optDate(field(fd, "dueDate")?.trim(), "วันครบกำหนด"),
      number: optText(field(fd, "number"), "เลขที่เอกสาร", 40),
      category: optText(field(fd, "category"), "หมวดหมู่", 100),
      refs: optText(field(fd, "refs"), "เอกสารอ้างอิง", 500),
      jobId: optId(field(fd, "jobId"), "งาน / PO"),
      description: optText(field(fd, "description")?.replace(/\r\n?/g, "\n") ?? null, "รายการ / หมายเหตุ", 5000),
    };
  } catch (e) {
    return userError(e) ?? prismaError(e);
  }
  const { date, partyId, subtotal, vatRate, dueDate, category, refs, jobId, description, whtLines, whtForm } = input;
  if (dueDate && dueDate < date) return fail("วันครบกำหนดต้องไม่ก่อนวันที่เอกสาร");

  // แก้ไข: ต้องเป็นเอกสารชนิดเดียวกัน (เปลี่ยน kind ระหว่างแก้ไขไม่ได้)
  const current = id ? await prisma.document.findFirst({ where: { id, kind }, select: { status: true, category: true, number: true } }) : null;
  if (id && !current) return fail("ไม่พบเอกสารนี้แล้ว อาจถูกลบไปก่อนหน้า");

  // สถานะต้องเป็นตัวเลือกของหมวดเอกสารนี้ (หรือคงสถานะเดิมของเอกสารที่แก้ไข)
  const status = input.status as DocStatus;
  if (!STATUSES.includes(status) || !(statusesFor(kind).includes(status) || status === current?.status)) return fail("สถานะไม่ถูกต้อง");
  // ใบกำกับภาษีที่ออกใบเสร็จแล้ว: ห้ามเปลี่ยนสถานะ/เลขที่ (กันออกใบเสร็จซ้ำ) จนกว่าจะยกเลิกใบเสร็จ
  if (kind === "TAX_INVOICE" && current && RECEIPT_LOCKED.includes(current.status)) {
    const changesNumber = !!input.number && input.number !== current.number;
    if ((status !== current.status || changesNumber) && (await liveReceiptCount(current.number)) > 0) return fail(RECEIPT_LOCK_MSG);
  }
  if (kind === "EXPENSE") {
    if (!category) return fail("กรุณาเลือกหมวดหมู่ค่าใช้จ่าย");
    if (!EXPENSE_CATEGORIES.includes(category) && category !== current?.category) return fail("หมวดหมู่ค่าใช้จ่ายไม่ถูกต้อง");
  }

  const party = isSales
    ? await prisma.customer.findUnique({ where: { id: partyId }, select: { name: true } })
    : await prisma.supplier.findUnique({ where: { id: partyId }, select: { name: true } });
  if (!party) return fail("ไม่พบผู้ติดต่อที่เลือก");

  // งาน / PO ต้องมีอยู่จริง และ (เอกสารขาย) ต้องเป็นงานของลูกค้ารายเดียวกัน
  if (jobId) {
    const job = await prisma.job.findUnique({ where: { id: jobId }, select: { customerId: true } });
    if (!job) return fail("ไม่พบงาน / PO ที่เลือก");
    if (isSales && job.customerId !== partyId) return fail("งาน / PO ที่เลือกเป็นของลูกค้ารายอื่น");
  }

  const vat = r2((subtotal * vatRate) / 100);
  // หัก ณ ที่จ่าย: เอกสาร WHT = รวมจากรายการเงินได้ · เอกสารอื่น = % ของยอดก่อน VAT
  const whtAmount = kind === "WHT" ? r2(whtLines.reduce((s, l) => s + l.tax, 0)) : r2((subtotal * input.whtRate) / 100);
  const rates = new Set(whtLines.map((l) => l.rate));
  const whtRate = kind === "WHT" ? (rates.size === 1 ? whtLines[0].rate : 0) : input.whtRate;
  const number = input.number ?? (id ? null : await nextNumber(kind, date));
  const data = {
    kind, ...(number ? { number } : {}), date, dueDate, status, category, refs, jobId,
    customerId: isSales ? partyId : null, supplierId: isSales ? null : partyId, partyName: party.name,
    subtotal, vat, total: r2(subtotal + vat), note: description, whtRate, whtAmount, whtForm,
    paidAt: status === "PAID" ? date : null,
  };
  try {
    await prisma.$transaction(async (tx) => {
      const doc = id
        ? await tx.document.update({ where: { id, kind }, data })
        : await tx.document.create({ data: { ...data, number: number! } });
      if (kind === "WHT") {
        await tx.whtLine.deleteMany({ where: { documentId: doc.id } });
        await tx.whtLine.createMany({ data: whtLines.map((l, i) => ({ documentId: doc.id, lineNo: i + 1, ...l })) });
        return;
      }
      // รายการเดียวจากช่อง "รายการ" (ใช้คำนวณยอดขายตามสินค้าในภาพรวม)
      await tx.documentItem.deleteMany({ where: { documentId: doc.id } });
      if (description) {
        await tx.documentItem.create({ data: { documentId: doc.id, lineNo: 1, description: description.split("\n")[0].slice(0, 200), qty: 1, unitPrice: subtotal, amount: subtotal } });
      }
    });
  } catch (e) { return prismaError(e, `เลขที่เอกสาร ${number} มีอยู่แล้ว`); }
  refresh();
  return ok();
}

export async function setDocumentStatus(id: string, status: string) {
  if (!(await controlUser("edit"))) return denied("edit");
  if (typeof id !== "string" || !/^[\w-]{1,64}$/.test(id)) return fail("ไม่พบเอกสาร");
  const doc = await prisma.document.findUnique({ where: { id }, select: { kind: true, paidAt: true, status: true, number: true } });
  if (!doc) return fail("ไม่พบเอกสาร");
  if (typeof status !== "string" || !statusesFor(doc.kind).includes(status as DocStatus)) return fail("สถานะไม่ถูกต้อง");
  if (doc.kind === "TAX_INVOICE" && RECEIPT_LOCKED.includes(doc.status) && status !== doc.status && (await liveReceiptCount(doc.number)) > 0)
    return fail(RECEIPT_LOCK_MSG);
  await prisma.document.update({ where: { id }, data: { status: status as DocStatus, paidAt: status === "PAID" ? doc.paidAt ?? new Date() : null } });
  refresh();
  return ok();
}

export async function deleteDocument(id: string) {
  const me = await controlUser("delete");
  if (!me) return denied("delete");
  try {
    const doc = await prisma.document.delete({ where: { id: idOf(id) }, select: { number: true, kind: true } });
    await audit("control.document.delete", { actor: { id: me.id, email: me.email }, target: id, detail: { number: doc.number, kind: doc.kind } });
  } catch (e) { return userError(e) ?? prismaError(e); }
  refresh();
  return ok();
}

/** คัดลอกเป็นเอกสารใหม่ (เลขใหม่ วันที่วันนี้ สถานะเริ่มต้น) */
export async function duplicateDocument(id: string) {
  if (!(await controlUser("create"))) return denied("create");
  if (typeof id !== "string" || !/^[\w-]{1,64}$/.test(id)) return fail("ไม่พบเอกสาร");
  const src = await prisma.document.findUnique({ where: { id }, include: { items: true, whtLines: true } });
  if (!src) return fail("ไม่พบเอกสาร");
  const date = today();
  const number = await nextNumber(src.kind, date);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id: _i, createdAt, updatedAt, items, whtLines, number: _n, ...rest } = src;
  try {
    await prisma.document.create({
      data: {
        ...rest, number, date, paidAt: null, source: "COMPANY_CONTROL",
        status: SALES.includes(src.kind) ? "PENDING" : src.kind === "PURCHASE_ORDER" ? "AWAITING_APPROVAL" : "PENDING",
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- ตัด id / documentId ออกก่อนคัดลอกรายการ
        items: { create: items.map(({ id: _x, documentId: _d, ...it }) => it) },
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- ตัด id / documentId ออกก่อนคัดลอกรายการเงินได้
        whtLines: { create: whtLines.map(({ id: _x, documentId: _d, ...l }) => l) },
      },
    });
  } catch (e) { return prismaError(e, `เลขที่เอกสาร ${number} ถูกใช้พร้อมกัน — กรุณาลองใหม่`); }
  refresh();
  return ok(`สร้าง ${number} แล้ว`);
}

/**
 * ใบกำกับภาษี → ออกใบเสร็จรับเงิน
 * กันกดพร้อมกัน/ซ้ำ: ใน transaction เดียว เปลี่ยนสถานะใบกำกับภาษีแบบมีเงื่อนไข (updateMany ... status not in)
 * ต้องได้ count = 1 เท่านั้นจึงสร้างใบเสร็จ (คำขอที่สองจะรอแถวถูกล็อกแล้วได้ count = 0)
 */
export async function issueReceipt(id: string) {
  if (!(await controlUser("create"))) return denied("create");
  if (!(await controlUser("edit"))) return denied("edit"); // เปลี่ยนสถานะใบกำกับภาษีเดิมด้วย
  if (typeof id !== "string" || !/^[\w-]{1,64}$/.test(id)) return fail("ออกใบเสร็จได้จากใบกำกับภาษีเท่านั้น");
  const date = today();
  let number: string;
  try {
    number = await prisma.$transaction(async (tx) => {
      const claimed = await tx.document.updateMany({
        where: { id, kind: "TAX_INVOICE", status: { notIn: ["RECEIPT_ISSUED", "PAID", "CANCELLED"] } },
        data: { status: "RECEIPT_ISSUED" },
      });
      if (claimed.count !== 1) {
        const inv = await tx.document.findUnique({ where: { id }, select: { kind: true, status: true } });
        if (!inv || inv.kind !== "TAX_INVOICE") throw new UserFacingError("ออกใบเสร็จได้จากใบกำกับภาษีเท่านั้น");
        if (inv.status === "CANCELLED") throw new UserFacingError("ใบกำกับภาษีนี้ถูกยกเลิกแล้ว");
        throw new UserFacingError("ใบกำกับภาษีนี้ออกใบเสร็จแล้ว");
      }
      const inv = await tx.document.findUniqueOrThrow({ where: { id } });
      // มีใบเสร็จ (ที่ยังไม่ยกเลิก) อ้างถึงใบกำกับภาษีนี้อยู่แล้ว → ไม่ออกซ้ำ (throw = rollback การเปลี่ยนสถานะด้านบน)
      if ((await liveReceiptCount(inv.number, tx)) > 0) throw new UserFacingError("ใบกำกับภาษีนี้มีใบเสร็จรับเงินอยู่แล้ว — ออกใบเสร็จซ้ำไม่ได้");
      const no = await nextNumber("RECEIPT", date, tx);
      await tx.document.create({
        data: {
          kind: "RECEIPT", number: no, date, customerId: inv.customerId, partyName: inv.partyName, refs: inv.number, jobId: inv.jobId,
          subtotal: inv.subtotal, vat: inv.vat, total: inv.total, whtRate: inv.whtRate, whtAmount: inv.whtAmount, status: "PAID", paidAt: date,
        },
      });
      await tx.document.update({ where: { id }, data: { refs: [inv.refs, no].filter(Boolean).join(" / ") } });
      return no;
    });
  } catch (e) {
    return userError(e) ?? prismaError(e, "เลขที่ใบเสร็จชนกับรายการที่สร้างพร้อมกัน — กรุณาลองใหม่อีกครั้ง");
  }
  refresh();
  return ok(`ออกใบเสร็จ ${number} แล้ว`);
}
