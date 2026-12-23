import { normalizeFolder } from "@/lib/microsoft/folder";

// ตั้งค่าการจัดเก็บข้อมูล (หน้า /ab-admin/settings/storage) — ใช้ได้ทั้ง client และ server
// ไฟล์อยู่ที่ <Root path>/<path ย่อย>/[ปี พ.ศ./[เดือน 01–12/]]<ชื่อไฟล์> ใน SharePoint หรือ OneDrive ที่เชื่อมต่อไว้

export const STORAGE_KINDS = [
  { key: "quotations", label: "ใบเสนอราคา (Quotation)", def: "Quotations", active: true },
  { key: "services", label: "Service Report", def: "ServiceReports", active: true },
  { key: "withholding", label: "หนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ)", def: "WithholdingTax", active: true },
  { key: "invoices", label: "ใบกำกับภาษี / ใบแจ้งหนี้ (Invoice)", def: "Invoices", active: false },
  { key: "billing", label: "ใบวางบิล", def: "Billing", active: false },
  { key: "receipts", label: "ใบเสร็จรับเงิน", def: "Receipts", active: false },
  { key: "purchaseOrders", label: "ใบสั่งซื้อ (PO)", def: "PurchaseOrders", active: false },
  { key: "expenses", label: "ค่าใช้จ่าย", def: "Expenses", active: false },
  { key: "uploads", label: "ไฟล์แนบทั่วไป", def: "Uploads", active: true },
  { key: "customers", label: "โลโก้ลูกค้า", def: "Customers", active: true },
] as const;
// active = ระบบใช้ path นี้อยู่แล้ว · false = เตรียมไว้สำหรับเอกสารที่ยังไม่มีหน้าพิมพ์

export type StorageKind = (typeof STORAGE_KINDS)[number]["key"];

export type StorageSettings = {
  paths: Record<StorageKind, string>;
  byYear: boolean; // แยกโฟลเดอร์ย่อยตามปี พ.ศ. (เอกสาร)
  byMonth: boolean; // แยกโฟลเดอร์ย่อยตามเดือน 01–12 ใต้โฟลเดอร์ปี (ใช้เมื่อ byYear เปิดอยู่)
  autoArchive: boolean; // สั่งพิมพ์แล้วบันทึก PDF อัตโนมัติ
};

export const DEFAULT_STORAGE: StorageSettings = {
  paths: Object.fromEntries(STORAGE_KINDS.map((k) => [k.key, k.def])) as Record<StorageKind, string>,
  byYear: true,
  byMonth: true,
  autoArchive: true,
};

/** อ่านค่าที่เก็บไว้ (ค่าที่ไม่มี/ไม่ถูกต้อง → ค่าเริ่มต้น) */
export function readStorage(raw: unknown): StorageSettings {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const p = o.paths && typeof o.paths === "object" ? (o.paths as Record<string, unknown>) : {};
  const paths = { ...DEFAULT_STORAGE.paths };
  for (const k of STORAGE_KINDS) {
    const v = typeof p[k.key] === "string" ? normalizeFolder(p[k.key] as string) : null;
    if (v !== null) paths[k.key] = v;
  }
  return {
    paths,
    byYear: typeof o.byYear === "boolean" ? o.byYear : DEFAULT_STORAGE.byYear,
    byMonth: typeof o.byMonth === "boolean" ? o.byMonth : DEFAULT_STORAGE.byMonth,
    autoArchive: typeof o.autoArchive === "boolean" ? o.autoArchive : DEFAULT_STORAGE.autoArchive,
  };
}

/** ข้อความเมื่อเชื่อมต่อ SharePoint / OneDrive อยู่แต่ไม่ได้กำหนด Root path
 *  (ระบบควบคุมบริษัทไม่บันทึกไฟล์ถ้าไม่มี Root path — กันไฟล์ไปอยู่ที่โฟลเดอร์บนสุดของคลังเอกสาร) */
export const ROOT_REQUIRED =
  "เชื่อมต่อ SharePoint / OneDrive อยู่ ต้องกำหนด Root path (เช่น Absolute/Documents) — ถ้าไม่มี Root path ระบบควบคุมบริษัทจะไม่บันทึกไฟล์";

/** Root path ว่างใช้ไม่ได้เมื่อเปิดใช้งาน SharePoint / OneDrive อยู่ (null = ผ่าน) */
export function rootPathError(root: string, connected: boolean): string | null {
  return connected && !root ? ROOT_REQUIRED : null;
}

/** ตรวจค่าที่ส่งมาจากหน้าตั้งค่า */
export function parseStorageInput(body: unknown): { root: string; settings: StorageSettings } | { error: string } {
  if (!body || typeof body !== "object") return { error: "ข้อมูลไม่ถูกต้อง" };
  const b = body as Record<string, unknown>;
  const root = normalizeFolder(typeof b.root === "string" ? b.root : "");
  if (root === null) return { error: "Root path ไม่ถูกต้อง (ห้ามมี : * ? \" < > | # % หรือ ..)" };
  const p = b.paths && typeof b.paths === "object" ? (b.paths as Record<string, unknown>) : {};
  const paths = { ...DEFAULT_STORAGE.paths };
  for (const k of STORAGE_KINDS) {
    const v = normalizeFolder(typeof p[k.key] === "string" ? (p[k.key] as string) : "");
    if (v === null) return { error: `path ของ ${k.label} ไม่ถูกต้อง` };
    paths[k.key] = v;
  }
  return { root, settings: { paths, byYear: b.byYear !== false, byMonth: b.byMonth !== false, autoArchive: b.autoArchive !== false } };
}

/** โฟลเดอร์ย่อยของเอกสาร: <path ย่อย>[/<ปี พ.ศ.>[/<เดือน 01–12>]] — เช่น Quotations/2569/12 */
export function docFolder(sub: string, yearBE: number, month: number, s: Pick<StorageSettings, "byYear" | "byMonth">): string {
  const mm = month >= 1 && month <= 12 ? String(month).padStart(2, "0") : "";
  return [sub, s.byYear ? String(yearBE) : "", s.byYear && s.byMonth ? mm : ""].filter(Boolean).join("/");
}
