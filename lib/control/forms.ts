// นิยามช่องกรอกของแต่ละฟอร์ม (ใช้กับ FormModal)
import type { Field } from "@/components/control/actions/FormModal";

// ลำดับและชื่อช่องตามฟอร์มต้นฉบับ (2 คอลัมน์)
export const customerFields: Field[] = [
  { name: "code", label: "Customer ID" },
  { name: "name", label: "ชื่อลูกค้า", required: true },
  { name: "creditDays", label: "Credit Term (วัน)", type: "number" },
  { name: "billingCycle", label: "รอบวางบิล", type: "dayrange" },
  { name: "chequeCycle", label: "รอบรับเช็ค/โอน", type: "dayrange" },
  { name: "whtRate", label: "WHT", type: "select", options: [{ value: "1", label: "1%" }, { value: "2", label: "2%" }, { value: "3", label: "3%" }, { value: "5", label: "5%" }] },
  { name: "contactName", label: "ผู้ติดต่อ" },
  { name: "email", label: "อีเมล", type: "email" },
  { name: "note", label: "หมายเหตุ" },
  { name: "taxId", label: "TAX ID" },
  { name: "address", label: "ที่อยู่" },
  { name: "phone", label: "โทรศัพท์" },
  { name: "postalCode", label: "รหัสไปรษณีย์" },
  { name: "branch", label: "สำนักงาน / สาขา" },
  { name: "logoUrl", label: "โลโก้ลูกค้า / Customer logo", type: "image" },
  { name: "pinned", label: "ปักหมุดลูกค้าที่ใช้บ่อย", type: "checkbox" },
];

// ผู้จำหน่าย / ผู้รับเงิน (cc_suppliers) — ใช้ในเอกสารซื้อ ค่าใช้จ่าย และ Supplier ของสินค้า
export const supplierFields: Field[] = [
  { name: "code", label: "รหัสผู้จำหน่าย", placeholder: "ว่าง = สร้างอัตโนมัติ (S001)" },
  { name: "name", label: "ชื่อผู้จำหน่าย / ผู้รับเงิน", required: true },
  { name: "taxId", label: "เลขผู้เสียภาษี (13 หลัก)" },
  { name: "phone", label: "โทรศัพท์" },
  { name: "email", label: "อีเมล", type: "email" },
  { name: "address", label: "ที่อยู่", type: "textarea", span: 2 },
];

export const productFields = (suppliers: { value: string; label: string }[]): Field[] => [
  { name: "partNo", label: "Part No.", required: true },
  { name: "image", label: "รูปสินค้า (ได้หลายรูป สูงสุด 8 รูป)", type: "photo", span: 2, hint: "รูปแรก = รูปหลัก · เผยแพร่ได้ = ใช้เป็นรูปและแกลเลอรีของสินค้าบนเว็บด้วย (ถ้าสินค้าบนเว็บยังไม่มีรูป)" },
  { name: "condition", label: "สภาพ", type: "select", options: ["New", "Used", "Refurbished"].map((v) => ({ value: v, label: v })) },
  { name: "publishable", label: "เผยแพร่บนเว็บไซต์", type: "select", required: true, options: [
    { value: "no", label: "เผยแพร่ไม่ได้ (ใช้ภายใน)" }, { value: "yes", label: "เผยแพร่ได้" },
  ], hint: "เผยแพร่ได้ = มีสินค้าบนเว็บ (สร้างให้อัตโนมัติ ไม่แสดงราคา/ต้นทุน/Supplier) · สต็อกบนเว็บ = พร้อมขาย" },
  { name: "supplierId", label: "Supplier", type: "select", options: suppliers },
  { name: "description", label: "รายละเอียดสินค้า", type: "textarea", required: true },
  { name: "stockQty", label: "คงเหลือยืนยัน", type: "number", hint: "ว่าง = ไม่มีรายการสต็อก" },
  { name: "reservedQty", label: "จองแล้ว", type: "number" },
  { name: "stockNote", label: "หมายเหตุสต็อก", placeholder: "เช่น รอยืนยันจำนวน" },
  { name: "refCost", label: "ราคาซื้ออ้างอิง (THB)", type: "number" },
  { name: "refCostNote", label: "หมายเหตุราคาซื้อ", placeholder: "เช่น หลายราคา" },
  { name: "lastQuotedPrice", label: "ราคาเสนอล่าสุด / หน่วย", type: "number" },
];

export const JOB_STATUS_OPTIONS = [
  { value: "WAITING_PO", label: "รอ PO" },
  { value: "PO_RECEIVED", label: "ได้รับ PO แล้ว" },
  { value: "APPROVED", label: "ลูกค้าอนุมัติแล้ว (รอ PO)" },
  { value: "IN_PROGRESS", label: "ดำเนินการ" },
  { value: "ORDERING", label: "สั่งซื้อของ" },
  { value: "WAITING_PARTS", label: "รอของ" },
  { value: "READY_TO_SHIP", label: "รับสินค้าแล้วรอจัดส่ง" },
  { value: "DELIVERED", label: "จัดส่งแล้ว" },
  { value: "CUSTOMER_SIGNED", label: "ลูกค้าเซ็นรับแล้ว" },
  { value: "CLOSED", label: "ปิดงาน" },
];

export const jobFields = (customers: { value: string; label: string }[], quotations: { value: string; label: string }[]): Field[] => [
  { name: "title", label: "ชื่องาน", required: true, span: 3 },
  { name: "customerId", label: "ลูกค้า", type: "select", options: customers, required: true, span: 2 },
  { name: "status", label: "สถานะ", type: "select", options: JOB_STATUS_OPTIONS, required: true },
  { name: "quotationId", label: "ใบเสนอราคา", type: "select", options: quotations },
  { name: "poNumber", label: "เลข PO" },
  { name: "poDate", label: "วันที่ PO", type: "date" },
  { name: "amount", label: "มูลค่างาน (ก่อน VAT)", type: "number" },
  { name: "shipDate", label: "กำหนดจัดส่ง", type: "date", hint: "เป็นกำหนดการ ยังไม่ใช่การยืนยันว่าส่งแล้ว" },
  { name: "deliveredAt", label: "วันที่ส่งจริง", type: "date" },
];

/** ฟอร์มส่งของ / ลูกค้าเซ็นรับ (ตามต้นแบบ) */
export const DELIVERY_STAGES = [
  { value: "PREPARE", label: "เตรียมส่ง" },
  { value: "DELIVERED", label: "จัดส่งแล้ว" },
  { value: "CUSTOMER_SIGNED", label: "ลูกค้าเซ็นรับแล้ว" },
];
export const deliveryFields = (reports: { value: string; label: string }[]): Field[] => [
  { name: "stage", label: "สถานะการส่ง", type: "select", options: DELIVERY_STAGES, required: true },
  { name: "deliveryNumber", label: "เลขใบส่งของ / Service Report / ใบวางบิล" },
  { name: "deliveredAt", label: "วันที่ส่งจริง", type: "date" },
  { name: "receivedAt", label: "วันที่ลูกค้ารับ", type: "date" },
  { name: "receiver", label: "ชื่อผู้รับ" },
  { name: "serviceReportId", label: "Service Report ของลูกค้านี้", type: "select", options: reports },
  { name: "deliveryNote", label: "หมายเหตุ", type: "textarea", hint: "จัดส่งแล้ว: ระบุวันที่ส่งจริง · ลูกค้าเซ็นรับแล้ว: ระบุวันที่รับและชื่อผู้รับ (แนบใบเซ็นรับใน Service Report / คลังไฟล์) · ไม่ปิดงานหรือเปลี่ยนยอดรับเงินอัตโนมัติ" },
];

export const WARRANTY_OPTIONS = [
  { value: "UNKNOWN", label: "ยังไม่ระบุประกัน" },
  { value: "IN_WARRANTY", label: "อยู่ในประกัน" },
  { value: "EXPIRED", label: "หมดประกัน" },
];

export const SR_MODES = [{ value: "scan", label: "แนบใบสแกน (เอกสารเซ็นแล้ว)" }, { value: "digital", label: "สร้างรายงานในระบบ" }];
export const SR_MACHINE_STATUS = [{ value: "Working", label: "Working" }, { value: "Break-down", label: "Break-down" }, { value: "Waiting for customer test run machine", label: "Waiting for customer test run machine" }, { value: "Inspected", label: "Inspected" }, { value: "Repaired", label: "Repaired" }, { value: "Job done", label: "Job done" }, { value: "อื่นๆ", label: "อื่นๆ" }];
export const SR_SERVICE_TYPES = [{ value: "Service", label: "Service" }, { value: "Inspection / PM", label: "Inspection / PM" }, { value: "Inspection", label: "Inspection" }, { value: "Repair / Overhaul", label: "Repair / Overhaul" }, { value: "Delivery", label: "Delivery" }];
export const SR_CASE_TYPES = [{ value: "งานใหม่", label: "งานใหม่" }, { value: "ติดตามผล", label: "ติดตามผล" }, { value: "เคลมประกัน", label: "เคลมประกัน" }];
export const SR_DURATION_UNITS = [{ value: "Hrs", label: "Hrs" }, { value: "Days", label: "Days" }, { value: "Job", label: "Job" }, { value: "Pc", label: "Pc" }, { value: "Pcs", label: "Pcs" }, { value: "Set", label: "Set" }];
export const SR_WARRANTY_MONTHS = [{ value: "3", label: "3 เดือน" }, { value: "6", label: "6 เดือน" }, { value: "12", label: "12 เดือน" }];
export const SR_DEFAULT_TERMS = "การรับประกันไม่ครอบคลุมความเสียหายจากการใช้งานผิดวิธี อุบัติเหตุ ไฟฟ้าผิดปกติ หรือสติกเกอร์รับประกันฉีกขาด/ถูกแกะ";

type Opt = { value: string; label: string };
export const serviceFields = (customers: Opt[], quotations: Opt[], jobs: Opt[] = [], reports: Opt[] = []): Field[] => [
  { name: "mode", label: "รูปแบบรายงาน", type: "select", options: SR_MODES, required: true },
  { name: "number", label: "เลข Report", placeholder: "ว่าง = สร้างอัตโนมัติ (SRYYYYMM-NNN)" },
  { name: "date", label: "วันที่", type: "date", required: true },
  { name: "customerId", label: "ลูกค้า", type: "select", options: customers, required: true, span: 3 },
  { name: "jobTitle", label: "ชื่องาน (Job Name)", required: true, span: 3 },
  { name: "machineName", label: "Machine Name" },
  { name: "machineSerial", label: "Machine Serial" },
  { name: "machineType", label: "Machine Type" },
  { name: "partNo", label: "Part No." },
  { name: "serialNo", label: "Serial No. (Part)" },
  { name: "location", label: "สถานที่", placeholder: "ว่าง = จังหวัดจากที่อยู่ลูกค้า" },
  { name: "engineer", label: "ผู้ตรวจ / Engineer (Check By)" },
  { name: "durationValue", label: "ระยะเวลาทำงาน", type: "number" },
  { name: "durationUnit", label: "หน่วย", type: "select", options: SR_DURATION_UNITS },
  { name: "machineStatus", label: "สถานะเครื่อง", type: "select", options: SR_MACHINE_STATUS },
  { name: "serviceType", label: "ประเภทงานบริการ", type: "select", options: SR_SERVICE_TYPES },
  { name: "caseType", label: "ประเภทเคส", type: "select", options: SR_CASE_TYPES },
  { name: "quotationId", label: "ใบเสนอราคา (ลูกค้าเดียวกัน)", type: "select", options: quotations },
  { name: "jobId", label: "งาน / PO (ลูกค้าเดียวกัน)", type: "select", options: jobs },
  { name: "previousReportId", label: "Report ก่อนหน้า (ลูกค้าเดียวกัน)", type: "select", options: reports },
  { name: "problem", label: "ปัญหา (Nature of problem)", type: "textarea", span: 3 },
  { name: "work", label: "รายละเอียดการตรวจ / บริการ / ผลทดสอบ", type: "textarea", span: 3, hint: "จำเป็นเมื่อเลือกรูปแบบ สร้างรายงานในระบบ" },
  { name: "recommendation", label: "ข้อแนะนำ (Recommended)", type: "textarea", span: 3 },
  { name: "warranty", label: "ประกัน", type: "select", options: WARRANTY_OPTIONS, required: true },
  { name: "warrantyStart", label: "เริ่มประกัน", type: "date" },
  { name: "warrantyMonths", label: "ระยะประกัน", type: "select", options: SR_WARRANTY_MONTHS, hint: "เลือกเริ่ม + ระยะ → คำนวณวันสิ้นสุดและสถานะประกันให้อัตโนมัติ" },
  { name: "warrantyUntil", label: "ประกันถึงวันที่", type: "date" },
  { name: "warrantyTerms", label: "เงื่อนไขการรับประกัน", type: "textarea", span: 3 },
  { name: "printWarranty", label: "พิมพ์กล่องรับประกันในรายงาน", type: "checkbox" },
];

export const DOC_STATUS_OPTIONS: Record<string, { value: string; label: string }[]> = {
  sales: [
    { value: "PENDING", label: "รอดำเนินการ" }, { value: "APPROVED", label: "อนุมัติแล้ว" }, { value: "RECEIPT_ISSUED", label: "เปิดใบเสร็จแล้ว" },
    { value: "PAID", label: "ชำระเงินแล้ว" }, { value: "CANCELLED", label: "ยกเลิก" },
  ],
  buy: [
    { value: "AWAITING_APPROVAL", label: "รออนุมัติ" }, { value: "APPROVED", label: "ดำเนินการแล้ว" }, { value: "RECEIVED", label: "รับสินค้าแล้ว" },
    { value: "CANCELLED", label: "ยกเลิก" },
  ],
  expenses: [
    { value: "PENDING", label: "รอดำเนินการ" }, { value: "PAID", label: "ชำระเงินแล้ว" }, { value: "ISSUED", label: "ออกแล้ว" }, { value: "CANCELLED", label: "ยกเลิก" },
  ],
  // หัก ณ ที่จ่าย (ตามต้นแบบ: รอดำเนินการ / ดำเนินการแล้ว)
  wht: [{ value: "PENDING", label: "รอดำเนินการ" }, { value: "ISSUED", label: "ดำเนินการแล้ว" }, { value: "CANCELLED", label: "ยกเลิก" }],
};

/** สถานะตามชนิดเอกสาร (ตามต้นแบบ) — ค่าในฐานข้อมูลใช้ร่วมกัน ป้ายต่างกันตามชนิด */
const C = { value: "CANCELLED", label: "ยกเลิก" };
export const DOC_STATUS_BY_KIND: Record<string, { value: string; label: string }[]> = {
  BILLING: [{ value: "PENDING", label: "รอวางบิล" }, { value: "APPROVED", label: "วางบิลแล้ว" }, { value: "RECEIPT_ISSUED", label: "เปิดใบเสร็จแล้ว" }, C],
  TAX_INVOICE: [{ value: "PENDING", label: "รอดำเนินการ" }, { value: "APPROVED", label: "ส่งเอกสารแล้ว" }, { value: "RECEIPT_ISSUED", label: "เปิดใบเสร็จแล้ว" }, C],
  RECEIPT: [{ value: "PENDING", label: "รอดำเนินการ" }, { value: "PAID", label: "เก็บเงินแล้ว" }, C],
  CASH_SALE: [{ value: "PENDING", label: "รอดำเนินการ" }, { value: "PAID", label: "เก็บเงินแล้ว" }, C],
  CREDIT_NOTE: [{ value: "PENDING", label: "รอดำเนินการ" }, { value: "APPROVED", label: "ดำเนินการแล้ว" }, C],
  DEBIT_NOTE: [{ value: "PENDING", label: "รอดำเนินการ" }, { value: "APPROVED", label: "ดำเนินการแล้ว" }, C],
  PURCHASE_ORDER: [{ value: "AWAITING_APPROVAL", label: "รออนุมัติ" }, { value: "APPROVED", label: "อนุมัติแล้ว" }, { value: "ISSUED", label: "ดำเนินการแล้ว" }, { value: "REJECTED", label: "ไม่อนุมัติ" }, C],
  RECEIVING: [{ value: "PENDING", label: "รอรับสินค้า" }, { value: "RECEIVED", label: "รับสินค้าแล้ว" }, { value: "RECEIPT_ISSUED", label: "รับใบเสร็จแล้ว" }, C],
  EXPENSE: [{ value: "PENDING", label: "รอดำเนินการ" }, { value: "AWAITING_PAYMENT", label: "รอชำระเงิน" }, { value: "PAID", label: "ชำระเงินแล้ว" }, C],
  PAYMENT_VOUCHER: [{ value: "PENDING", label: "รอดำเนินการ" }, { value: "AWAITING_PAYMENT", label: "รอชำระเงิน" }, { value: "PAID", label: "ชำระเงินแล้ว" }, C],
  WHT: [{ value: "PENDING", label: "รอดำเนินการ" }, { value: "ISSUED", label: "ดำเนินการแล้ว" }, C],
};
const LEGACY_STATUS_LABEL: Record<string, string> = {
  DRAFT: "ฉบับร่าง", PENDING: "รอดำเนินการ", AWAITING_APPROVAL: "รออนุมัติ", APPROVED: "ดำเนินการแล้ว", RECEIPT_ISSUED: "เปิดใบเสร็จแล้ว",
  PAID: "ชำระเงินแล้ว", RECEIVED: "รับสินค้าแล้ว", ISSUED: "ออกแล้ว", AWAITING_PAYMENT: "รอชำระเงิน", REJECTED: "ไม่อนุมัติ", CANCELLED: "ยกเลิก",
};
/** ตัวเลือกสถานะของชนิดเอกสาร (ถ้ามีสถานะเดิมที่ไม่อยู่ในรายการ จะแสดงต่อท้ายเพื่อไม่ให้ค่าหาย) */
export const docStatusOptions = (kind: string, current?: string | null) => {
  const xs = DOC_STATUS_BY_KIND[kind] ?? Object.entries(LEGACY_STATUS_LABEL).map(([value, label]) => ({ value, label }));
  return current && !xs.some((x) => x.value === current) ? [...xs, { value: current, label: `${LEGACY_STATUS_LABEL[current] ?? current} (เดิม)` }] : xs;
};
export const docStatusLabel = (kind: string, status: string) =>
  DOC_STATUS_BY_KIND[kind]?.find((x) => x.value === status)?.label ?? LEGACY_STATUS_LABEL[status] ?? status;

// ---------------------------------------------------------------- หัก ณ ที่จ่าย
export const WHT_FORMS = ["ภ.ง.ด.3", "ภ.ง.ด.53", "ภ.ง.ด.1ก", "ภ.ง.ด.1ก พิเศษ", "ภ.ง.ด.2", "ภ.ง.ด.2ก", "ภ.ง.ด.3ก"] as const;
/** ประเภทเงินได้ที่ใช้บ่อย + อัตราที่ตั้งให้เมื่อเลือก (แก้อัตราเองได้ทุกแถว — ตรวจอัตราที่ถูกต้องกับนักบัญชี) */
export const WHT_INCOME_PRESETS: { label: string; rate: number }[] = [
  { label: "ค่าบริการ / ค่าจ้างทำของ (ม.40(7)(8))", rate: 3 },
  { label: "ค่าวิชาชีพอิสระ (ม.40(6))", rate: 3 },
  { label: "ค่าธรรมเนียม / ค่านายหน้า (ม.40(2))", rate: 3 },
  { label: "ค่าเช่า (ม.40(5))", rate: 5 },
  { label: "ค่าโฆษณา", rate: 2 },
  { label: "ค่าขนส่ง", rate: 1 },
  { label: "รางวัล / ส่งเสริมการขาย", rate: 3 },
  { label: "ดอกเบี้ย (ม.40(4)(ก))", rate: 1 },
  { label: "เงินปันผล (ม.40(4)(ข))", rate: 10 },
];
const WHT_RATE_OPTIONS = [
  { value: "0", label: "ไม่หัก" }, { value: "1", label: "หัก 1%" }, { value: "2", label: "หัก 2%" }, { value: "3", label: "หัก 3%" }, { value: "5", label: "หัก 5%" },
];

/** เอกสารที่มีการรับ / จ่ายเงิน (ต้องกรอกข้อมูลชำระเมื่อสถานะชำระแล้ว ตามต้นแบบ) */
export const PAYABLE_KINDS = ["RECEIPT", "CASH_SALE", "RECEIVING", "EXPENSE", "PAYMENT_VOUCHER"];
export const PAY_CHANNELS = [
  { value: "TRANSFER", label: "โอนเงิน" }, { value: "CASH", label: "เงินสด" }, { value: "CHEQUE", label: "เช็ค" }, { value: "CARD", label: "บัตรเครดิต" },
];

/** ฟอร์มเอกสารหัก ณ ที่จ่าย (หนังสือรับรอง 50 ทวิ) */
const whtFields = (parties: { value: string; label: string }[], jobs: { value: string; label: string }[]): Field[] => [
  { name: "number", label: "เลขที่เอกสาร", placeholder: "ว่าง = สร้างอัตโนมัติ (WT)" },
  { name: "date", label: "วันที่จ่าย / วันที่เอกสาร", type: "date", required: true },
  { name: "whtForm", label: "แบบฟอร์ม", type: "select", options: WHT_FORMS.map((f) => ({ value: f, label: f })), required: true, hint: "บุคคลธรรมดา = ภ.ง.ด.3 · นิติบุคคล = ภ.ง.ด.53" },
  { name: "status", label: "สถานะ", type: "select", options: DOC_STATUS_OPTIONS.wht, required: true },
  { name: "partyId", label: "ผู้ถูกหัก ณ ที่จ่าย", type: "select", options: parties, required: true, span: 2, hint: "ที่อยู่และเลขผู้เสียภาษีในหนังสือรับรองใช้จากข้อมูลผู้จำหน่าย · ไม่มีในรายการ? เพิ่มได้ที่เมนู ผู้จำหน่าย" },
  { name: "whtLines", label: "ประเภทเงินได้ที่จ่าย", type: "whtlines", required: true, span: 2 },
  { name: "jobId", label: "งาน / PO", type: "select", options: jobs },
  { name: "refs", label: "เอกสารอ้างอิง", placeholder: "เช่น EXP2026100012" },
  { name: "description", label: "หมายเหตุ", type: "textarea" },
];

// ตามต้นแบบ + หมวดเดิมที่มีข้อมูลอยู่แล้ว (ซื้อของ/วัสดุไว้ให้บริการ, ค่าใช้จ่ายทั่วไป)
export const EXPENSE_CATEGORIES = [
  "ค่าเดินทางและที่พัก", "ค่าน้ำมัน/แก๊ส/รถยนต์", "ค่าจ้าง/บริการ", "ซื้อสินค้าไว้ขาย", "สินค้า/วัตถุดิบ/แพคเกจจิ้ง",
  "โปรแกรม/ซอฟท์แวร์/แอพลิเคชั่น", "ภาษีและทะเบียน", "โทรศัพท์", "ซื้อของ/วัสดุไว้ให้บริการ", "ค่าใช้จ่ายทั่วไป", "อื่น ๆ",
];

export const documentFields = (section: "sales" | "buy" | "expenses", kind: string, parties: { value: string; label: string }[], jobs: { value: string; label: string }[]): Field[] =>
  kind === "WHT" ? whtFields(parties, jobs) : [
  { name: "number", label: "เลขที่เอกสาร", placeholder: "ว่าง = สร้างอัตโนมัติ" },
  { name: "date", label: "วันที่", type: "date", required: true },
  kind === "EXPENSE"
    ? { name: "category", label: "หมวดหมู่", type: "select", options: EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c })), required: true }
    : { name: "dueDate", label: "ครบกำหนด", type: "date", ...(section === "sales" ? { hint: "ว่าง = คำนวณจาก Credit Term ของลูกค้า" } : {}) },
  { name: "partyId", label: section === "sales" ? "ลูกค้า" : "ผู้จำหน่าย / ผู้รับเงิน", type: "select", options: parties, required: true, span: 2, ...(section === "sales" ? {} : { hint: "ไม่มีในรายการ? เพิ่มได้ที่เมนู ผู้จำหน่าย" }) },
  { name: "status", label: "สถานะ", type: "select", options: docStatusOptions(kind), required: true },
  { name: "subtotal", label: "ยอดก่อน VAT (THB)", type: "number", required: true },
  { name: "vatRate", label: "VAT", type: "select", options: [{ value: "7", label: "VAT 7%" }, { value: "0", label: "ไม่มี VAT" }], required: true },
  { name: "whtRate", label: "หัก ณ ที่จ่าย", type: "select", options: WHT_RATE_OPTIONS, required: true, hint: "% ของยอดก่อน VAT" },
  { name: "jobId", label: "งาน / PO", type: "select", options: jobs },
  { name: "refs", label: "เอกสารอ้างอิง", span: 3, placeholder: "เช่น INV2026110004 / RE2026110006" },
  { name: "description", label: "รายการ / หมายเหตุ", type: "textarea" },
  ...(PAYABLE_KINDS.includes(kind) ? [
    { name: "paidAt", label: section === "sales" ? "วันที่รับเงิน" : "วันที่จ่ายเงิน", type: "date", hint: "จำเป็นเมื่อสถานะ ชำระเงินแล้ว / เก็บเงินแล้ว" },
    { name: "paidAmount", label: section === "sales" ? "ยอดที่รับจริง" : "ยอดที่จ่ายจริง", type: "number", hint: "ว่าง = ยอดรวมหลังหัก ณ ที่จ่าย" },
    { name: "payChannel", label: "ช่องทาง", type: "select", options: PAY_CHANNELS },
  ] satisfies Field[] : []),
];
