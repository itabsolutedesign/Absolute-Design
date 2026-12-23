import type { DocKind } from "@/lib/control/db";

/** สร้างเอกสารต่อจากเอกสารเดิม (ตามต้นแบบ) — ต้นทาง → ปลายทางที่อนุญาต */
export const DOC_FLOWS: Partial<Record<DocKind, { kind: DocKind; label: string }[]>> = {
  BILLING: [{ kind: "TAX_INVOICE", label: "สร้างใบกำกับภาษี" }, { kind: "RECEIPT", label: "สร้างใบเสร็จรับเงิน" }],
  TAX_INVOICE: [{ kind: "CREDIT_NOTE", label: "สร้างใบลดหนี้" }, { kind: "DEBIT_NOTE", label: "สร้างใบเพิ่มหนี้" }],
  PURCHASE_ORDER: [{ kind: "RECEIVING", label: "สร้างใบรับสินค้า" }, { kind: "EXPENSE", label: "บันทึกค่าใช้จ่าย" }],
  RECEIVING: [{ kind: "EXPENSE", label: "บันทึกค่าใช้จ่าย" }],
  EXPENSE: [{ kind: "PAYMENT_VOUCHER", label: "สร้างใบสำคัญจ่าย" }],
};
