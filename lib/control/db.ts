import { prisma as base } from "@/lib/prisma";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";

// ฐานข้อมูลของระบบควบคุมบริษัท (/control-company)
// โค้ดที่ย้ายมาจาก Absolute-Design-control เรียก prisma.customer, prisma.quotation ... ตามชื่อเดิม
// ไฟล์นี้จับคู่ชื่อเดิมกับ model Cc* (ตาราง cc_*) จึงไม่ชนกับ Customer / Product ของเว็บไซต์

type Client = PrismaClient | Prisma.TransactionClient;

function delegates(c: Client) {
  return {
    user: c.ccUser,
    customer: c.ccCustomer,
    supplier: c.ccSupplier,
    product: c.ccProduct,
    quotation: c.ccQuotation,
    quotationItem: c.ccQuotationItem,
    serviceReport: c.ccServiceReport,
    job: c.ccJob,
    jobEvent: c.ccJobEvent,
    document: c.ccDocument,
    documentItem: c.ccDocumentItem,
    whtLine: c.ccWhtLine,
    journalEntry: c.ccJournalEntry,
    journalLine: c.ccJournalLine,
    file: c.ccFile,
  };
}
export type ControlDb = ReturnType<typeof delegates>;

/** client ภายใน interactive transaction: ตารางเดิม + $executeRaw (เช่น pg_advisory_xact_lock) */
export type ControlTx = ControlDb & { $executeRaw: Prisma.TransactionClient["$executeRaw"] };
type TxOptions = { maxWait?: number; timeout?: number };

function $transaction<T>(fn: (tx: ControlTx) => Promise<T>, opts?: TxOptions): Promise<T>;
function $transaction(ops: Prisma.PrismaPromise<unknown>[]): Promise<unknown[]>;
function $transaction(arg: ((tx: ControlTx) => Promise<unknown>) | Prisma.PrismaPromise<unknown>[], opts?: TxOptions) {
  return typeof arg === "function"
    ? base.$transaction((tx) => arg({ ...delegates(tx), $executeRaw: tx.$executeRaw.bind(tx) }), opts)
    : base.$transaction(arg);
}

export const prisma = {
  ...delegates(base),
  $transaction,
  $queryRaw: base.$queryRaw.bind(base),
};

// ชื่อชนิดข้อมูลเดิมของต้นทาง (import type { DocKind } from "@prisma/client")
export { Prisma } from "@/generated/prisma/client";
export type {
  CcDiscountType as DiscountType,
  CcQuotationStatus as QuotationStatus,
  CcWarrantyStatus as WarrantyStatus,
  CcJobStatus as JobStatus,
  CcDocKind as DocKind,
  CcDocStatus as DocStatus,
  CcDocSource as DocSource,
  CcJournalBook as JournalBook,
} from "@/generated/prisma/client";
