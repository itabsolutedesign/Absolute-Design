/** คำนวณยอดเอกสารหลายรายการ (ใช้ทั้งหน้าจอและ server ให้ผลตรงกัน) */
export type PriceMode = "EXCL" | "INCL" | "NONE";
export const PRICE_MODES: { value: PriceMode; label: string }[] = [
  { value: "EXCL", label: "ราคาไม่รวม VAT" },
  { value: "INCL", label: "ราคารวม VAT" },
  { value: "NONE", label: "ไม่มี VAT" },
];
export const VAT_PCT = 7;
export const MAX_DOC_LINES = 100;

export type DocItemsValue = {
  mode: "items" | "refs";
  priceMode: PriceMode;
  discountType: "AMOUNT" | "PERCENT";
  discountValue: number;
  whtRate: number;
  whtBase: number | null; // null = ฐานภาษีทั้งหมด
  lines: { description: string; qty: number; unit: string; unitPrice: number }[];
  refIds: string[];
};

/** เอกสารที่เลือกอ้างอิงได้ (ใบกำกับภาษี / ใบสั่งซื้อ ฯลฯ ของคู่ค้ารายเดียวกัน) */
export type RefOption = { id: string; label: string; partyId: string | null; subtotal: number; vat: number; total: number; wht: number };
/** ชนิดเอกสารที่เลือกเอกสารอ้างอิงได้ → ชนิดเอกสารต้นทาง */
export const REF_SOURCES: Record<string, string[]> = {
  BILLING: ["TAX_INVOICE"],
  RECEIPT: ["TAX_INVOICE"],
  PAYMENT_VOUCHER: ["PURCHASE_ORDER", "RECEIVING", "EXPENSE"],
};

export const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;

export function calcItems(v: Pick<DocItemsValue, "priceMode" | "discountType" | "discountValue" | "whtRate" | "whtBase" | "lines">) {
  const lines = v.lines.map((l) => ({ ...l, amount: r2(l.qty * l.unitPrice) }));
  const gross = r2(lines.reduce((s, l) => s + l.amount, 0));
  const discount = r2(v.discountType === "PERCENT" ? (gross * v.discountValue) / 100 : v.discountValue);
  const net = r2(gross - discount);
  const rate = v.priceMode === "NONE" ? 0 : VAT_PCT;
  const base = v.priceMode === "INCL" ? r2(net / (1 + rate / 100)) : net;
  const vat = v.priceMode === "INCL" ? r2(net - base) : r2((base * rate) / 100);
  const whtBase = v.whtBase == null ? base : v.whtBase;
  const wht = r2((whtBase * v.whtRate) / 100);
  const total = r2(base + vat);
  return { lines, gross, discount, base, vat, rate, whtBase, wht, total, pay: r2(total - wht) };
}
