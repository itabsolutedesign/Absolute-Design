"use client";
import { useState } from "react";
import { fmt } from "@/components/control/ui";
import { WHT_INCOME_PRESETS } from "@/lib/control/forms";

// รายการเงินได้ของเอกสารหัก ณ ที่จ่าย — ส่งเป็น JSON ใน input ชื่อ name (server ตรวจและคำนวณภาษีใหม่เสมอ)
type Line = { incomeType: string; amount: string; rate: string };

const r2 = (x: number) => Math.round(x * 100) / 100;
const numOf = (v: string) => {
  const x = Number(v.replace(/,/g, ""));
  return Number.isFinite(x) ? x : 0;
};

function parse(v: string): Line[] {
  try {
    const xs = JSON.parse(v) as { incomeType?: unknown; amount?: unknown; rate?: unknown }[];
    if (Array.isArray(xs) && xs.length)
      return xs.map((x) => ({ incomeType: String(x.incomeType ?? ""), amount: x.amount == null ? "" : String(x.amount), rate: x.rate == null ? "3" : String(x.rate) }));
  } catch {
    /* ค่าว่าง / ไม่ใช่ JSON → เริ่มด้วยแถวเปล่า */
  }
  return [{ incomeType: WHT_INCOME_PRESETS[0].label, amount: "", rate: String(WHT_INCOME_PRESETS[0].rate) }];
}

export default function WhtLinesInput({ id, name, defaultValue }: { id: string; name: string; defaultValue: string }) {
  const [lines, setLines] = useState<Line[]>(() => parse(defaultValue));
  const set = (i: number, patch: Partial<Line>) => setLines((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const onIncome = (i: number, v: string) => {
    const preset = WHT_INCOME_PRESETS.find((p) => p.label === v);
    set(i, preset ? { incomeType: v, rate: String(preset.rate) } : { incomeType: v });
  };
  const rows = lines.map((l) => {
    const amount = numOf(l.amount), rate = numOf(l.rate);
    return { amount, tax: r2((amount * rate) / 100) };
  });
  const totalAmount = r2(rows.reduce((s, r) => s + r.amount, 0));
  const totalTax = r2(rows.reduce((s, r) => s + r.tax, 0));
  const listId = `${id}-presets`;

  return (
    <div id={id} className="wht-lines">
      <input type="hidden" name={name} value={JSON.stringify(lines)} />
      <datalist id={listId}>
        {WHT_INCOME_PRESETS.map((p) => <option key={p.label} value={p.label} />)}
      </datalist>
      <table className="mini" style={{ width: "100%" }}>
        <thead>
          <tr>
            <th>ประเภทเงินได้</th>
            <th className="r" style={{ width: 140 }}>จำนวนเงินที่จ่าย</th>
            <th className="r" style={{ width: 90 }}>อัตรา %</th>
            <th className="r" style={{ width: 110 }}>ภาษีที่หัก</th>
            <th style={{ width: 36 }} />
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td>
                <input className="input" list={listId} value={l.incomeType} onChange={(e) => onIncome(i, e.target.value)} placeholder="เลือกหรือพิมพ์ประเภทเงินได้" aria-label={`ประเภทเงินได้ แถว ${i + 1}`} maxLength={200} />
              </td>
              <td>
                <input className="input" type="number" min="0" step="0.01" inputMode="decimal" value={l.amount} onChange={(e) => set(i, { amount: e.target.value })} aria-label={`จำนวนเงินที่จ่าย แถว ${i + 1}`} style={{ textAlign: "right" }} />
              </td>
              <td>
                <input className="input" type="number" min="0" max="100" step="0.01" inputMode="decimal" value={l.rate} onChange={(e) => set(i, { rate: e.target.value })} aria-label={`อัตรา แถว ${i + 1}`} style={{ textAlign: "right" }} />
              </td>
              <td className="r num">{fmt(rows[i].tax)}</td>
              <td className="r">
                {lines.length > 1 && (
                  <button type="button" className="btn xs" onClick={() => setLines((xs) => xs.filter((_, j) => j !== i))} aria-label={`นำแถว ${i + 1} ออก`}>
                    ×
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th className="r">รวม</th>
            <th className="r num">{fmt(totalAmount)}</th>
            <th />
            <th className="r num">{fmt(totalTax)}</th>
            <th />
          </tr>
        </tfoot>
      </table>
      {lines.length < 20 && (
        <button type="button" className="btn xs" style={{ marginTop: 8 }} onClick={() => setLines((xs) => [...xs, { incomeType: "", amount: "", rate: "3" }])}>
          ＋ เพิ่มรายการเงินได้
        </button>
      )}
    </div>
  );
}
