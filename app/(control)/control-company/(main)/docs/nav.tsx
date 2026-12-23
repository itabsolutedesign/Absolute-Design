import type { DocsNavItem } from "@/components/control/docs/DocsShell";
import type { DocKind } from "@/lib/control/db";
import { DI } from "@/components/control/docs/doc-icons";

const L = (href: string, label: string, icon: React.ReactNode, sub = false): DocsNavItem => ({ type: "link", href, label, icon, sub });
const HOME = L("/control-company/overview", "ภาพรวม / สำรองข้อมูล", DI.home);
const FOOT: DocsNavItem = { type: "hint", text: "Company Control · หมวดเอกสาร" };

export const SALES = {
  billing: "ใบวางบิล", "tax-invoice": "ใบกำกับภาษี", receipt: "ใบเสร็จรับเงิน",
  "cash-sale": "ขายเงินสด", "credit-note": "ใบลดหนี้", "debit-note": "ใบเพิ่มหนี้",
} as const;
export const BUY = { po: "ใบสั่งซื้อ", receiving: "ใบรับสินค้า" } as const;
export const EXPENSES = { expenses: "ค่าใช้จ่าย", wht: "หัก ณ ที่จ่าย", "payment-voucher": "ใบเตรียมจ่าย / ใบสำคัญจ่าย" } as const;
export const ACCOUNTS = {
  "journal-general": "สมุดรายวันทั่วไป", "journal-buy": "สมุดรายวันซื้อ", "journal-sell": "สมุดรายวันขาย",
  "journal-pay": "สมุดรายวันจ่าย", "journal-receive": "สมุดรายวันรับ", ledger: "บัญชีแยกประเภท", closing: "ปิดงบบัญชี",
  "report-trial": "งบทดลอง", "report-pl": "งบกำไรขาดทุน", "report-bs": "งบดุล",
  "vat-sales": "รายงานภาษีขาย", "vat-purchase": "รายงานภาษีซื้อ", "wht-report": "รายงานหัก ณ ที่จ่าย (ภ.ง.ด.)",
} as const;

export const salesNav: DocsNavItem[] = [
  L("/control-company/docs/sales/billing", SALES.billing, DI.billing),
  L("/control-company/docs/sales/tax-invoice", SALES["tax-invoice"], DI.doc),
  L("/control-company/docs/sales/receipt", SALES.receipt, DI.receipt),
  { type: "hr" },
  L("/control-company/docs/sales/cash-sale", SALES["cash-sale"], DI.cash),
  { type: "hr" },
  L("/control-company/docs/sales/credit-note", SALES["credit-note"], DI.minus),
  L("/control-company/docs/sales/debit-note", SALES["debit-note"], DI.plus),
  { type: "hr" },
  { type: "hint", text: "ใบเสนอราคาใช้ใน Company Control ตัวเดิม ไม่ได้นำใบเสนอราคาจาก Flow มาในรุ่นนี้" },
  { type: "hr" },
  HOME, FOOT,
];
export const buyNav: DocsNavItem[] = [
  L("/control-company/docs/buy/po", BUY.po, DI.cart),
  L("/control-company/docs/buy/receiving", BUY.receiving, DI.box),
  { type: "hr" }, HOME, FOOT,
];
export const expensesNav: DocsNavItem[] = [
  L("/control-company/docs/expenses/expenses", EXPENSES.expenses, DI.expense),
  L("/control-company/docs/expenses/wht", EXPENSES.wht, DI.percent),
  L("/control-company/docs/expenses/payment-voucher", EXPENSES["payment-voucher"], DI.card),
  { type: "hr" }, HOME, FOOT,
];
const A = (k: keyof typeof ACCOUNTS, icon: React.ReactNode, sub = false) => L(`/control-company/docs/accounts/${k}`, ACCOUNTS[k], icon, sub);
export const accountsNav: DocsNavItem[] = [
  { type: "group", label: "สมุดรายวัน", icon: DI.book, open: true, children: [
    A("journal-general", DI.book), A("journal-buy", DI.book, true), A("journal-sell", DI.book, true),
    A("journal-pay", DI.book, true), A("journal-receive", DI.book, true),
  ] },
  A("ledger", DI.grid),
  A("closing", DI.check),
  { type: "group", label: "รายงานด้านบัญชี", icon: DI.report, children: [A("report-trial", DI.report, true), A("report-pl", DI.report, true), A("report-bs", DI.report, true)] },
  { type: "group", label: "บริหารภาษี", icon: DI.vat, children: [A("vat-sales", DI.vat, true), A("vat-purchase", DI.vat, true), A("wht-report", DI.percent, true)] },
  { type: "hr" }, HOME, FOOT,
];

/** slug ใน URL → ชนิดเอกสารในฐานข้อมูล */
export const KIND: Record<string, DocKind> = {
  billing: "BILLING", "tax-invoice": "TAX_INVOICE", receipt: "RECEIPT", "cash-sale": "CASH_SALE",
  "credit-note": "CREDIT_NOTE", "debit-note": "DEBIT_NOTE", po: "PURCHASE_ORDER", receiving: "RECEIVING",
  expenses: "EXPENSE", wht: "WHT", "payment-voucher": "PAYMENT_VOUCHER",
};
export const JOURNAL_BOOK = {
  "journal-general": "GENERAL", // ทั่วไป = ทุกสมุด
  "journal-buy": "PURCHASE", "journal-sell": "SALES", "journal-pay": "PAYMENT", "journal-receive": "RECEIPT",
} as const;
