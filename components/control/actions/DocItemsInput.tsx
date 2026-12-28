"use client";
import { useEffect, useRef, useState } from "react";
import { fmt } from "@/components/control/ui";
import { calcItems, MAX_DOC_LINES, PRICE_MODES, type DocItemsValue, type PriceMode, type RefOption } from "@/lib/control/doc-calc";
export type { RefOption };

type Line = { description: string; qty: string; unit: string; unitPrice: string };
const numOf = (v: string) => {
  const x = Number(String(v).replace(/,/g, ""));
  return Number.isFinite(x) ? x : 0;
};
const blank = (): Line => ({ description: "", qty: "1", unit: "", unitPrice: "" });

function parse(v: string): { value: Omit<DocItemsValue, "lines">; lines: Line[] } {
  let o: Partial<DocItemsValue> = {};
  try { o = JSON.parse(v || "{}") as Partial<DocItemsValue>; } catch { /* ค่าเริ่มต้น */ }
  const lines = (o.lines ?? []).map((l) => ({ description: l.description ?? "", qty: String(l.qty ?? 1), unit: l.unit ?? "", unitPrice: l.unitPrice == null ? "" : String(l.unitPrice) }));
  return {
    value: {
      mode: o.mode === "refs" ? "refs" : "items", priceMode: (["EXCL", "INCL", "NONE"].includes(o.priceMode ?? "") ? o.priceMode : "EXCL") as PriceMode,
      discountType: o.discountType === "PERCENT" ? "PERCENT" : "AMOUNT", discountValue: Number(o.discountValue ?? 0) || 0,
      whtRate: Number(o.whtRate ?? 0) || 0, whtBase: o.whtBase == null ? null : Number(o.whtBase), refIds: o.refIds ?? [],
    },
    lines: lines.length ? lines : [blank()],
  };
}

/** ช่องรายการสินค้า/บริการของเอกสาร + ส่วนลด + รูปแบบราคา + หัก ณ ที่จ่าย (หรือเลือกเอกสารอ้างอิง) — ส่งเป็น JSON ใน input ชื่อ name
 *  server คำนวณยอดใหม่ทุกครั้ง หน้าจอนี้แสดงผลให้ดูก่อนบันทึกเท่านั้น */
export default function DocItemsInput({ id, name, defaultValue, refOptions, refLabel, partyField = "partyId" }: {
  id: string; name: string; defaultValue: string; refOptions?: RefOption[]; refLabel?: string; partyField?: string;
}) {
  const [init] = useState(() => parse(defaultValue));
  const [lines, setLines] = useState<Line[]>(init.lines);
  const [mode, setMode] = useState(init.value.mode);
  const [priceMode, setPriceMode] = useState<PriceMode>(init.value.priceMode);
  const [discountType, setDiscountType] = useState(init.value.discountType);
  const [discountValue, setDiscountValue] = useState(init.value.discountValue ? String(init.value.discountValue) : "");
  const [whtRate, setWhtRate] = useState(String(init.value.whtRate));
  const [whtBase, setWhtBase] = useState(init.value.whtBase == null ? "" : String(init.value.whtBase));
  const [refIds, setRefIds] = useState<string[]>(init.value.refIds);
  const [partyId, setPartyId] = useState<string>("");
  const box = useRef<HTMLDivElement>(null);

  // ติดตามคู่ค้าที่เลือกในฟอร์ม (กรองเอกสารอ้างอิงให้เหลือเฉพาะรายเดียวกัน)
  useEffect(() => {
    const form = box.current?.closest("form");
    const sel = form?.querySelector<HTMLSelectElement>(`select[name="${partyField}"]`);
    if (!sel) return;
    const on = () => setPartyId(sel.value);
    on();
    sel.addEventListener("change", on);
    return () => sel.removeEventListener("change", on);
  }, [partyField]);

  const set = (i: number, patch: Partial<Line>) => setLines((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const value: DocItemsValue = {
    mode, priceMode, discountType, discountValue: numOf(discountValue), whtRate: numOf(whtRate), whtBase: whtBase.trim() === "" ? null : numOf(whtBase),
    lines: lines.filter((l) => l.description.trim() || numOf(l.unitPrice)).map((l) => ({ description: l.description, qty: numOf(l.qty), unit: l.unit, unitPrice: numOf(l.unitPrice) })),
    refIds,
  };
  const c = calcItems(value);
  const candidates = (refOptions ?? []).filter((o) => !partyId || o.partyId === partyId || refIds.includes(o.id));
  const picked = (refOptions ?? []).filter((o) => refIds.includes(o.id));
  const refTotals = picked.reduce((s, o) => ({ subtotal: s.subtotal + o.subtotal, vat: s.vat + o.vat, total: s.total + o.total, wht: s.wht + o.wht }), { subtotal: 0, vat: 0, total: 0, wht: 0 });

  return (
    <div id={id} ref={box} className="doc-items">
      <input type="hidden" name={name} value={JSON.stringify(value)} />
      {refOptions && (
        <div className="seg" role="tablist" style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <button type="button" className={`btn xs${mode === "items" ? " primary" : ""}`} onClick={() => setMode("items")}>กรอกรายการ</button>
          <button type="button" className={`btn xs${mode === "refs" ? " primary" : ""}`} onClick={() => setMode("refs")}>{refLabel ?? "เลือกเอกสารที่บันทึกไว้"}</button>
        </div>
      )}

      {mode === "refs" && refOptions ? (
        <>
          <table className="mini" style={{ width: "100%" }}>
            <thead><tr><th style={{ width: 36 }} /><th>เอกสาร</th><th className="r">ยอดก่อน VAT</th><th className="r">VAT</th><th className="r">หัก ณ ที่จ่าย</th><th className="r">รวม</th></tr></thead>
            <tbody>
              {candidates.length === 0 && <tr><td colSpan={6} className="muted">{partyId ? "ไม่มีเอกสารค้างของคู่ค้ารายนี้" : "เลือกคู่ค้าก่อน เพื่อแสดงเอกสารที่อ้างอิงได้"}</td></tr>}
              {candidates.map((o) => (
                <tr key={o.id}>
                  <td><input type="checkbox" aria-label={`เลือก ${o.label}`} checked={refIds.includes(o.id)} onChange={(e) => setRefIds((xs) => (e.target.checked ? [...xs, o.id] : xs.filter((x) => x !== o.id)))} /></td>
                  <td>{o.label}</td><td className="r num">{fmt(o.subtotal)}</td><td className="r num">{fmt(o.vat)}</td><td className="r num">{fmt(o.wht)}</td><td className="r num">{fmt(o.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><th /><th className="r">รวม {picked.length} ใบ</th><th className="r num">{fmt(refTotals.subtotal)}</th><th className="r num">{fmt(refTotals.vat)}</th><th className="r num">{fmt(refTotals.wht)}</th><th className="r num">{fmt(refTotals.total)}</th></tr></tfoot>
          </table>
          <small className="muted">ยอดเงินใช้ตามเอกสารที่เลือก · ยอดชำระ {fmt(refTotals.total - refTotals.wht)}</small>
        </>
      ) : (
        <>
          <table className="mini" style={{ width: "100%" }}>
            <thead>
              <tr><th>รายการ</th><th className="r" style={{ width: 80 }}>จำนวน</th><th style={{ width: 80 }}>หน่วย</th><th className="r" style={{ width: 120 }}>ราคา/หน่วย</th><th className="r" style={{ width: 110 }}>จำนวนเงิน</th><th style={{ width: 36 }} /></tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td><input className="input" value={l.description} onChange={(e) => set(i, { description: e.target.value })} placeholder="ชื่อสินค้า / บริการ" aria-label={`รายการ แถว ${i + 1}`} maxLength={500} /></td>
                  <td><input className="input" type="number" min="0" step="any" inputMode="decimal" value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} aria-label={`จำนวน แถว ${i + 1}`} style={{ textAlign: "right" }} /></td>
                  <td><input className="input" value={l.unit} onChange={(e) => set(i, { unit: e.target.value })} aria-label={`หน่วย แถว ${i + 1}`} maxLength={20} /></td>
                  <td><input className="input" type="number" min="0" step="0.01" inputMode="decimal" value={l.unitPrice} onChange={(e) => set(i, { unitPrice: e.target.value })} aria-label={`ราคาต่อหน่วย แถว ${i + 1}`} style={{ textAlign: "right" }} /></td>
                  <td className="r num">{fmt(numOf(l.qty) * numOf(l.unitPrice))}</td>
                  <td className="r">{lines.length > 1 && <button type="button" className="btn xs" onClick={() => setLines((xs) => xs.filter((_, j) => j !== i))} aria-label={`นำแถว ${i + 1} ออก`}>×</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {lines.length < MAX_DOC_LINES && <button type="button" className="btn xs" style={{ marginTop: 8 }} onClick={() => setLines((xs) => [...xs, blank()])}>＋ เพิ่มรายการ</button>}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginTop: 14 }}>
            <label className="small">รูปแบบราคา
              <div className="select" style={{ width: "100%" }}><select value={priceMode} onChange={(e) => setPriceMode(e.target.value as PriceMode)}>{PRICE_MODES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select></div>
            </label>
            <label className="small">ส่วนลด
              <div style={{ display: "flex", gap: 6 }}>
                <input className="input" type="number" min="0" step="0.01" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} style={{ textAlign: "right" }} aria-label="ส่วนลด" />
                <div className="select" style={{ width: 80 }}><select value={discountType} onChange={(e) => setDiscountType(e.target.value as "AMOUNT" | "PERCENT")} aria-label="หน่วยส่วนลด"><option value="AMOUNT">บาท</option><option value="PERCENT">%</option></select></div>
              </div>
            </label>
            <label className="small">หัก ณ ที่จ่าย
              <div className="select" style={{ width: "100%" }}><select value={whtRate} onChange={(e) => setWhtRate(e.target.value)}>{[0, 1, 2, 3, 5].map((r) => <option key={r} value={r}>{r ? `หัก ${r}%` : "ไม่หัก"}</option>)}</select></div>
            </label>
            {numOf(whtRate) > 0 && (
              <label className="small">ฐานหัก ณ ที่จ่าย
                <input className="input" type="number" min="0" step="0.01" value={whtBase} onChange={(e) => setWhtBase(e.target.value)} placeholder={`ว่าง = ${fmt(c.base)}`} style={{ textAlign: "right" }} />
              </label>
            )}
          </div>

          <table className="mini" style={{ width: 320, marginLeft: "auto", marginTop: 12 }}>
            <tbody>
              <tr><td>รวมก่อนส่วนลด</td><td className="r num">{fmt(c.gross)}</td></tr>
              {c.discount > 0 && <tr><td>ส่วนลด</td><td className="r num">-{fmt(c.discount)}</td></tr>}
              <tr><td>ฐานภาษี (ยอดก่อน VAT)</td><td className="r num">{fmt(c.base)}</td></tr>
              <tr><td>VAT {c.rate}%</td><td className="r num">{fmt(c.vat)}</td></tr>
              <tr><th>รวมทั้งสิ้น</th><th className="r num">{fmt(c.total)}</th></tr>
              {c.wht > 0 && <tr><td>หัก ณ ที่จ่าย {numOf(whtRate)}%</td><td className="r num">-{fmt(c.wht)}</td></tr>}
              {c.wht > 0 && <tr><th>ยอดชำระ</th><th className="r num">{fmt(c.pay)}</th></tr>}
            </tbody>
          </table>
          {(c.discount < 0 || c.discount > c.gross) && <div className="small" style={{ color: "var(--danger)" }}>ส่วนลดต้องไม่เกินยอดรวม</div>}
          {c.wht > 0 && c.whtBase > c.base && <div className="small" style={{ color: "var(--danger)" }}>ฐานหัก ณ ที่จ่ายต้องไม่เกินฐานภาษี</div>}
        </>
      )}
    </div>
  );
}
