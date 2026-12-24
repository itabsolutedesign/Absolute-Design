import { Suspense } from "react";
import { canViewControl } from "@/lib/control/session";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/control/db";
import { num, thDate } from "@/lib/control/queries";
import { docStatusLabel, PAY_CHANNELS } from "@/lib/control/forms";
import { PRICE_MODES } from "@/lib/control/doc-calc";
import { bahtText } from "@/lib/control/baht-text";
import { fmt } from "@/components/control/ui";
import Letterhead from "../../Letterhead";

const TITLE: Record<string, string> = {
  BILLING: "ใบวางบิล / Billing Note", TAX_INVOICE: "ใบกำกับภาษี / Tax Invoice", RECEIPT: "ใบเสร็จรับเงิน / Receipt", CASH_SALE: "บิลเงินสด / Cash Sale",
  CREDIT_NOTE: "ใบลดหนี้ / Credit Note", DEBIT_NOTE: "ใบเพิ่มหนี้ / Debit Note", PURCHASE_ORDER: "ใบสั่งซื้อ / Purchase Order", RECEIVING: "ใบรับสินค้า / Goods Receipt",
  EXPENSE: "บันทึกค่าใช้จ่าย / Expense", PAYMENT_VOUCHER: "ใบสำคัญจ่าย / Payment Voucher",
};

/** พิมพ์เอกสารขาย / ซื้อ / ค่าใช้จ่าย (ไม่รวมหนังสือรับรองหัก ณ ที่จ่าย ซึ่งมีหน้าของตัวเอง) — หมายเหตุภายในไม่พิมพ์ */
async function PrintDocContent({ params }: { params: Promise<{ id: string }> }) {
  await connection(); // อ่านข้อมูลจริงทุกครั้ง (Next 16 cacheComponents)
  if (!(await canViewControl())) return null; // ไม่มีสิทธิ์ → ไม่ดึงข้อมูล (layout แสดงข้อความแจ้ง)
  const { id } = await params;
  if (!/^[\w-]{1,64}$/.test(id)) notFound();
  const d = await prisma.document.findUnique({ where: { id }, include: { customer: true, supplier: true, job: { select: { title: true, poNumber: true } }, items: { orderBy: { lineNo: "asc" } } } });
  if (!d || d.kind === "WHT") notFound();
  const party = d.customer ?? d.supplier;
  const sub = num(d.subtotal), vat = num(d.vat), total = num(d.total), wht = num(d.whtAmount), gross = num(d.grossAmount) || sub, disc = num(d.discount);
  const lines = d.items.length ? d.items : [];
  const channel = PAY_CHANNELS.find((c) => c.value === d.payChannel)?.label;
  return (
    <>
      <title>{d.number}</title>
      <Letterhead title={TITLE[d.kind] ?? d.kind} number={d.number} date={thDate(d.date)} />
      {d.status === "CANCELLED" && <div style={{ position: "fixed", top: "40%", left: 0, right: 0, textAlign: "center", fontSize: 90, color: "rgba(200,0,0,.15)", transform: "rotate(-20deg)", pointerEvents: "none" }}>ยกเลิก</div>}
      <div className="pbox" style={{ display: "flex", justifyContent: "space-between", gap: 20 }}>
        <div>
          <div><b>{d.customer ? "ลูกค้า" : "ผู้จำหน่าย / ผู้รับเงิน"}</b> {d.partyName}</div>
          <div className="small">{party?.address}</div>
          <div className="small">เลขผู้เสียภาษี {party?.taxId ?? "—"}</div>
        </div>
        <div className="small" style={{ textAlign: "right", lineHeight: 1.7 }}>
          {d.dueDate && <div>ครบกำหนด {thDate(d.dueDate)}</div>}
          {d.refs && <div>อ้างอิง {d.refs}</div>}
          {d.job && <div>งาน {d.job.poNumber ? `PO ${d.job.poNumber} · ` : ""}{d.job.title}</div>}
          {d.category && <div>หมวด {d.category}</div>}
          <div>สถานะ {docStatusLabel(d.kind, d.status)}</div>
        </div>
      </div>
      <table className="ptable items">
        <thead><tr><th style={{ width: 40 }}>#</th><th>รายการ</th><th className="r">จำนวน</th><th>หน่วย</th><th className="r">ราคา/หน่วย</th><th className="r">จำนวนเงิน</th></tr></thead>
        <tbody>
          {lines.length === 0 && <tr><td>1</td><td>{(d.note ?? "").split("\n")[0] || "—"}</td><td className="r">1</td><td /><td className="r">{fmt(sub)}</td><td className="r">{fmt(sub)}</td></tr>}
          {lines.map((i) => (
            <tr key={i.id}>
              <td>{i.lineNo}</td><td style={{ whiteSpace: "pre-wrap" }}>{i.description}</td>
              <td className="r">{num(i.qty)}</td><td>{i.unit ?? ""}</td><td className="r">{fmt(num(i.unitPrice))}</td><td className="r">{fmt(num(i.amount))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="ptable totals">
        <tbody>
          {disc > 0 && <tr><th>รวมก่อนส่วนลด</th><td className="r">{fmt(gross)}</td></tr>}
          {disc > 0 && <tr><th>ส่วนลด</th><td className="r">-{fmt(disc)}</td></tr>}
          <tr><th>ฐานภาษี (ยอดก่อน VAT)</th><td className="r">{fmt(sub)}</td></tr>
          <tr><th>VAT {vat ? "7%" : "0%"}</th><td className="r">{fmt(vat)}</td></tr>
          <tr><th>รวมทั้งสิ้น</th><td className="r"><b>{fmt(total)}</b></td></tr>
          {wht > 0 && <tr><th>หัก ณ ที่จ่าย{num(d.whtRate) ? ` ${num(d.whtRate)}%` : ""}</th><td className="r">-{fmt(wht)}</td></tr>}
          {wht > 0 && <tr><th>ยอดชำระ</th><td className="r"><b>{fmt(total - wht)}</b></td></tr>}
        </tbody>
      </table>
      <div className="small" style={{ marginTop: 8 }}>({bahtText(total - wht)}) · {PRICE_MODES.find((p) => p.value === d.priceMode)?.label}</div>
      {d.paidAt && <div className="small" style={{ marginTop: 6 }}>ชำระเมื่อ {thDate(d.paidAt)}{d.paidAmount != null ? ` · ${fmt(num(d.paidAmount))} บาท` : ""}{channel ? ` · ${channel}` : ""}</div>}
      <div className="signs"><div>ผู้จัดทำ</div><div>{d.customer ? "ผู้รับเอกสาร" : "ผู้อนุมัติ"}</div></div>
    </>
  );
}

// เนื้อหาหน้าอยู่ใน <Suspense> ของหน้าเอง (Next 16: อ่าน session/ข้อมูลภายใน Suspense → เปลี่ยนหน้าได้ทันที)
export default function PrintDoc(props: Parameters<typeof PrintDocContent>[0]) {
  return (
    <Suspense fallback={<p className="muted" style={{ padding: 24 }}>กำลังโหลด...</p>}>
      <PrintDocContent {...props} />
    </Suspense>
  );
}
