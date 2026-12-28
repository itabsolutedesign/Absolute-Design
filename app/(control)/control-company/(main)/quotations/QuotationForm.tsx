"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { fmt } from "@/components/control/ui";
import { togglePinCustomer } from "@/lib/control/actions/customers";
import { DatePicker } from "@/components/control/actions/Pickers";
import { saveQuotation, type QuotationInput } from "./actions";
import type { QuotationEdit } from "@/lib/control/queries";

type Customer = { id: string; code: string; name: string; taxId: string | null; address: string | null; pinned: boolean; whtRate: number | null };
type Item = { key: number; detail: string; workType: string; qty: string; unit: string; price: string; cost: string };

const WORK_TYPES = ["ขายสินค้า", "งานบริการ", "งานซ่อม"];
const UNITS = ["ชิ้น", "ชุด", "Ea.", "Set", "Lot"];
const VALIDITY = ["7 วัน", "15 วัน", "30 วัน", "60 วัน"];
/** ประเภทงานที่เป็นงานบริการ (ฐานหัก ณ ที่จ่าย ตามต้นแบบ: หักเฉพาะค่าบริการ) */
const SERVICE_TYPES = ["งานบริการ", "งานซ่อม"];
const PAYMENT = ["เงินสด", "เครดิต 30 วัน", "เครดิต 45 วัน", "เครดิต 60 วัน", "เครดิต 90 วัน"];
// key ต้องเหมือนกันทั้งฝั่ง server และ client (ห้ามใช้ Date.now / Math.random → hydration error)
const newItem = (key = 1): Item => ({ key, detail: "", workType: "", qty: "", unit: "", price: "", cost: "" });
const n = (s: string) => Number(String(s).replace(/,/g, "")) || 0;
const str = (v: number | string | null | undefined) => (v == null ? "" : String(v));

export default function QuotationForm({ customers, nextSeq, edit, can = { create: true, edit: true } }: {
  customers: Customer[]; nextSeq: number; edit: QuotationEdit | null;
  /** สิทธิ์ของผู้ใช้ (ปิดปุ่มที่ใช้ไม่ได้ — server action ตรวจซ้ำเสมอ) */
  can?: { create: boolean; edit: boolean };
}) {
  const router = useRouter();
  const today = new Date();
  const [id, setId] = useState<string | null>(edit?.id ?? null);
  const [tab, setTab] = useState(0);
  const [date, setDate] = useState(edit?.date ?? today.toISOString().slice(0, 10));
  const [yearBE, setYearBE] = useState(str(edit?.yearBE ?? today.getFullYear() + 543));
  const [month, setMonth] = useState(str(edit?.month ?? today.getMonth() + 1));
  const [seq, setSeq] = useState(str(edit?.seq));
  const [revise, setRevise] = useState(str(edit?.revise ?? 0));
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState(edit?.customerId ?? "");
  const [validity, setValidity] = useState(edit?.validity ?? "");
  const [payment, setPayment] = useState(edit?.paymentTerm ?? "");
  const [items, setItems] = useState<Item[]>(
    edit?.items.length
      ? edit.items.map((i, k) => ({ key: k + 1, detail: i.detail, workType: i.workType ?? "", qty: str(i.qty), unit: i.unit ?? "", price: str(i.unitPrice), cost: str(i.unitCost) }))
      : [newItem()],
  );
  const [discType, setDiscType] = useState<"AMOUNT" | "PERCENT">(edit?.discountType ?? "AMOUNT");
  const [discount, setDiscount] = useState(edit?.discountValue ? str(edit.discountValue) : "");
  const [wht, setWht] = useState(str(edit?.whtRate ?? 0));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [loading, setLoading] = useState<string | null>(null); // ข้อความหน้าต่าง Loading ตอนบันทึก + สร้าง PDF

  const customer = customers.find((c) => c.id === customerId);
  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return s ? customers.filter((c) => c.name.toLowerCase().includes(s) || (c.taxId ?? "").includes(s) || c.code.toLowerCase().includes(s) || c.id === customerId) : customers;
  }, [customers, search, customerId]);

  const sub = items.reduce((s, i) => s + n(i.qty) * n(i.price), 0);
  const disc = discType === "PERCENT" ? (sub * n(discount)) / 100 : n(discount);
  const pre = Math.max(0, sub - disc);
  const vat = pre * 0.07;
  const total = pre + vat;
  // หัก ณ ที่จ่าย: ฐาน = รายการงานบริการ/งานซ่อม (เฉลี่ยส่วนลดตามสัดส่วน)
  const serviceSub = items.filter((i) => SERVICE_TYPES.includes(i.workType)).reduce((s, i) => s + n(i.qty) * n(i.price), 0);
  const whtBase = sub ? serviceSub * (pre / sub) : 0;
  const whtAmt = whtBase * (n(wht) / 100);
  const unclassified = n(wht) > 0 && items.some((i) => n(i.price) && !i.workType);
  const costTotal = items.reduce((s, i) => s + n(i.qty) * n(i.cost), 0);
  const seqShown = seq || String(nextSeq);
  const qtNo = `QT${yearBE.slice(2)}${month.padStart(2, "0")} - ${seqShown.padStart(3, "0")}${n(revise) ? ` - R${revise.padStart(2, "0")}` : ""}`;

  const set = (key: number, k: keyof Item, v: string) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, [k]: v } : x)));
  const wrap = (key: number, mark: string) => {
    const el = document.getElementById(`detail-${key}`) as HTMLTextAreaElement | null;
    const it = items.find((x) => x.key === key);
    if (!el || !it) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const sel = it.detail.slice(a, b) || "ข้อความ";
    set(key, "detail", it.detail.slice(0, a) + mark + sel + mark + it.detail.slice(b));
  };

  const reset = () => {
    setId(null); setSeq(""); setRevise("0"); setCustomerId(""); setSearch(""); setValidity(""); setPayment("");
    setItems([newItem()]); setDiscount(""); setDiscType("AMOUNT"); setWht("0"); setMsg(null); setTab(0);
    router.replace("/control-company/quotations");
  };

  // ใบเดิม = ต้องมีสิทธิ์แก้ไข · ใบใหม่ = ต้องมีสิทธิ์เพิ่ม
  const canSave = id ? can.edit : can.create;

  /**
   * preview = บันทึก แล้วเปิดหน้าดูใบเสนอราคาในแท็บใหม่
   * print = บันทึก → สร้าง PDF ฝั่งเซิร์ฟเวอร์ (เก็บลง SharePoint / OneDrive) → ไปหน้ารายการใบเสนอราคา (ไม่เปิดแท็บใหม่)
   */
  const submit = (mode: "preview" | "print") => {
    if (!canSave) return;
    const win = mode === "preview" ? window.open("about:blank", "_blank") : null;
    const input: QuotationInput = {
      id, date, yearBE: n(yearBE), month: n(month), seq: seq ? n(seq) : null, revise: n(revise),
      customerId: customerId || null, validity: validity || null, paymentTerm: payment || null,
      discountType: discType, discountValue: n(discount), whtRate: n(wht),
      items: items.map((i) => ({ detail: i.detail, workType: i.workType || null, qty: n(i.qty), unit: i.unit || null, unitPrice: n(i.price), unitCost: i.cost === "" ? null : n(i.cost) })),
    };
    setMsg(null);
    if (mode === "print") setLoading("กำลังบันทึกใบเสนอราคา...");
    start(async () => {
      const r = await saveQuotation(input);
      if (!r.ok) { win?.close(); setLoading(null); setMsg({ ok: false, text: r.error }); return; }
      setId(r.id);
      setSeq(r.number.split(" - ")[1].replace(/^0+/, ""));
      router.replace(`/control-company/quotations?id=${r.id}`);
      if (mode === "preview") {
        setMsg({ ok: true, text: `บันทึก ${r.number} แล้ว` });
        if (win) win.location.href = `/control-company/print/quotations/${r.id}?preview=1`;
        return;
      }

      setLoading(`กำลังสร้าง PDF ${r.number}...`);
      try {
        const res = await fetch("/api/control-company/print-pdf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "quotations", id: r.id }),
        });
        const d = (await res.json().catch(() => ({}))) as { ok?: boolean; skipped?: boolean; message?: string; name?: string; folder?: string; webUrl?: string | null };
        if (!res.ok || !d.ok) throw new Error(d.message || `สร้าง PDF ไม่สำเร็จ (HTTP ${res.status})`);
        // ไปหน้ารายการ เปิดที่ปี/เดือนของใบนี้ และแจ้งผล
        const q = new URLSearchParams({ year: String(input.yearBE), month: String(input.month), saved: r.number });
        if (d.skipped) q.set("pdf", "off");
        else if (d.webUrl) q.set("pdf", d.webUrl);
        router.push(`/control-company/register?${q}`);
      } catch (e) {
        setLoading(null);
        setMsg({ ok: false, text: `บันทึก ${r.number} แล้ว แต่สร้าง PDF ไม่สำเร็จ: ${(e as Error).message}` });
      }
    });
  };

  return (
    <div className="panel" style={{ padding: "16px 32px 0" }}>
      {loading && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-busy="true"
          aria-label={loading}
          style={{ position: "fixed", inset: 0, zIndex: 100, display: "grid", placeItems: "center", background: "rgba(16,41,43,.45)" }}
        >
          <div style={{ background: "#fff", borderRadius: 16, padding: "28px 36px", display: "flex", alignItems: "center", gap: 16, boxShadow: "0 20px 50px rgba(0,0,0,.2)" }}>
            <span className="cc-spin" aria-hidden="true" />
            <div>
              <div style={{ fontWeight: 700 }}>{loading}</div>
              <div className="small muted" style={{ marginTop: 4 }}>อาจใช้เวลา 5–15 วินาที — ไม่ต้องปิดหน้านี้</div>
            </div>
          </div>
        </div>
      )}
      <div className="q-tabs">
        <button className={`q-tab ${tab === 0 ? "on" : ""}`} onClick={() => setTab(0)}>กรอกใบเสนอราคา</button>
        <button className={`q-tab ${tab === 1 ? "on" : ""}`} onClick={() => setTab(1)}>คำนวณต้นทุน</button>
        <button className="q-tab" onClick={reset}>เริ่มใบใหม่</button>
      </div>

      <div className="q-layout">
        <div>
          {tab === 1 ? (
            <section className="q-sec">
              <div className="q-sec-head"><span className="q-no">฿</span><h3>คำนวณต้นทุนและกำไร</h3></div>
              <table className="mini">
                <thead><tr><th>รายการ</th><th className="r">จำนวน</th><th className="r">ราคา/หน่วย</th><th className="r" style={{ width: 150 }}>ต้นทุน/หน่วย</th><th className="r">กำไร</th><th className="r">%</th></tr></thead>
                <tbody>
                  {items.map((it, idx) => {
                    const rev = n(it.qty) * n(it.price), cost = n(it.qty) * n(it.cost), gp = rev - cost;
                    return (
                      <tr key={it.key}>
                        <td>{idx + 1}. {it.detail.replace(/\*\*|__/g, "").split("\n")[0] || "—"}</td>
                        <td className="r">{n(it.qty)}</td><td className="r">{fmt(n(it.price))}</td>
                        <td className="r"><input className="input soft" style={{ height: 36, textAlign: "right" }} inputMode="decimal" value={it.cost} onChange={(e) => set(it.key, "cost", e.target.value)} /></td>
                        <td className="r" style={{ color: gp < 0 ? "var(--danger)" : undefined }}>{fmt(gp)}</td>
                        <td className="r">{rev ? `${((gp / rev) * 100).toFixed(1)}%` : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr><th>รวม (ก่อนส่วนลด)</th><th /><th className="r">{fmt(sub)}</th><th className="r">{fmt(costTotal)}</th><th className="r">{fmt(sub - costTotal)}</th><th className="r">{sub ? `${(((sub - costTotal) / sub) * 100).toFixed(1)}%` : "—"}</th></tr>
                  <tr><th>หลังส่วนลด</th><th /><th className="r">{fmt(pre)}</th><th className="r">{fmt(costTotal)}</th><th className="r">{fmt(pre - costTotal)}</th><th className="r">{pre ? `${(((pre - costTotal) / pre) * 100).toFixed(1)}%` : "—"}</th></tr>
                </tfoot>
              </table>
              <p className="small muted">ต้นทุนบันทึกไปพร้อมใบเสนอราคา และไม่แสดงในเอกสารที่พิมพ์</p>
            </section>
          ) : (
            <>
              <section className="q-sec">
                <div className="q-sec-head"><span className="q-no">01</span><h3>ข้อมูลเอกสาร</h3><span className="q-tag">{id || customerId ? qtNo : "QT—"}</span></div>
                <div className="fgrid">
                  <div className="field"><label>วันที่</label><DatePicker value={date} onChange={(v) => { setDate(v); if (v) { setYearBE(String(+v.slice(0, 4) + 543)); setMonth(String(+v.slice(5, 7))); } }} className="input soft" style={{ height: 50 }} clearable={false} /></div>
                  <div className="field"><label>ปี QT (พ.ศ.)</label><input className="input soft" value={yearBE} onChange={(e) => setYearBE(e.target.value)} /></div>
                  <div className="field">
                    <label>เดือน QT</label>
                    <div className="select soft"><select value={month} onChange={(e) => setMonth(e.target.value)}>{Array.from({ length: 12 }, (_, i) => <option key={i}>{i + 1}</option>)}</select></div>
                  </div>
                  <div className="field"><label>ลำดับ QT</label><input className="input soft" inputMode="numeric" placeholder={`เช่น ${String(nextSeq).padStart(3, "0")} (ว่าง = อัตโนมัติ)`} value={seq} onChange={(e) => setSeq(e.target.value)} /></div>
                  <div className="field"><label>Revise</label><input className="input soft" inputMode="numeric" value={revise} onChange={(e) => setRevise(e.target.value)} /></div>
                </div>
              </section>

              <section className="q-sec">
                <div className="q-sec-head"><span className="q-no">02</span><h3>ลูกค้าและเงื่อนไข</h3></div>
                <div className="field"><label>ค้นหาลูกค้า</label><input className="input soft" placeholder="พิมพ์ชื่อหรือเลขผู้เสียภาษี" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
                <div className="field" style={{ marginTop: 10 }}>
                  <label>ชื่อลูกค้า</label>
                  <div className="select soft" style={{ width: "100%" }}>
                    <select value={customerId} onChange={(e) => {
                      setCustomerId(e.target.value);
                      const c = customers.find((x) => x.id === e.target.value);
                      if (c?.whtRate != null) setWht(String(c.whtRate));
                    }}>
                      <option value="">เลือกลูกค้า</option>
                      {filtered.map((c) => <option key={c.id} value={c.id}>{c.pinned ? "★ " : ""}{c.name}</option>)}
                    </select>
                  </div>
                </div>
                <button className="btn" style={{ marginTop: 2, color: "var(--muted)" }} type="button" disabled={!customer || pending || !can.edit}
                  onClick={() => customer && start(async () => { await togglePinCustomer(customer.id); start(() => router.refresh()); })}>
                  {customer?.pinned ? "★ เลิกปักหมุดลูกค้านี้" : "☆ ปักหมุดลูกค้าที่ใช้บ่อย"}
                </button>
                <div className="note-box">
                  {customer ? <>{customer.address ?? "—"}<br />เลขผู้เสียภาษี {customer.taxId ?? "—"}</> : "เลือกลูกค้าเพื่อแสดงที่อยู่และเลขผู้เสียภาษี"}
                </div>
                <div className="fgrid two">
                  <div className="field"><label>Validity</label><div className="select soft"><select value={validity} onChange={(e) => setValidity(e.target.value)}><option value="">เลือกอายุใบเสนอราคา</option>{[...VALIDITY, ...(validity && !VALIDITY.includes(validity) ? [validity] : [])].map((v) => <option key={v}>{v}</option>)}</select></div></div>
                  <div className="field"><label>Payment</label><div className="select soft"><select value={payment} onChange={(e) => setPayment(e.target.value)}><option value="">เลือกเงื่อนไขการชำระเงิน</option>{[...PAYMENT, ...(payment && !PAYMENT.includes(payment) ? [payment] : [])].map((v) => <option key={v}>{v}</option>)}</select></div></div>
                </div>
              </section>

              <section className="q-sec">
                <div className="q-sec-head">
                  <span className="q-no">03</span><h3>รายละเอียดงาน</h3>
                  <button className="btn" style={{ fontWeight: 700, color: "var(--text)" }} onClick={() => setItems((x) => [...x, newItem(Math.max(0, ...x.map((y) => y.key)) + 1)])}>+ เพิ่มรายการ</button>
                </div>
                {items.map((it, idx) => (
                  <div key={it.key} style={{ marginBottom: 28 }}>
                    <div className="q-item-head">
                      รายการ {idx + 1}
                      <button className="btn xs" style={{ color: "var(--muted-2)" }} disabled={items.length === 1} onClick={() => setItems((x) => x.filter((y) => y.key !== it.key))}>ลบรายการ</button>
                    </div>
                    <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                      <button className="btn sm" style={{ color: "var(--text)" }} onClick={() => wrap(it.key, "**")}><b>B</b>&nbsp;ตัวหนา</button>
                      <button className="btn sm" style={{ color: "var(--text)" }} onClick={() => wrap(it.key, "__")}><u>U</u>&nbsp;ขีดเส้นใต้</button>
                    </div>
                    <div className="field"><label>รายละเอียด</label><textarea id={`detail-${it.key}`} className="input soft" value={it.detail} onChange={(e) => set(it.key, "detail", e.target.value)} /></div>
                    <div className="field" style={{ marginTop: 16 }}>
                      <label>เพิ่มรูปประกอบ / ไฟล์สแกน (JPG / PNG / WebP / PDF)</label>
                      <input className="input soft" type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" style={{ paddingTop: 10 }} />
                      <div className="small" style={{ marginTop: 6, color: "var(--text-2)" }}>เลือกได้หลายรูป เพิ่มครั้งถัดไปได้ สูงสุด 12 รูปต่อรายการ</div>
                    </div>
                    <div className="field" style={{ marginTop: 16 }}>
                      <label>ประเภทงาน</label>
                      <div className="select soft"><select value={it.workType} onChange={(e) => set(it.key, "workType", e.target.value)}><option value="">เลือกประเภทงาน</option>{WORK_TYPES.map((v) => <option key={v}>{v}</option>)}</select></div>
                    </div>
                    <div className="fgrid" style={{ marginTop: 16 }}>
                      <div className="field"><label>จำนวน</label><input className="input soft" inputMode="decimal" value={it.qty} onChange={(e) => set(it.key, "qty", e.target.value)} /></div>
                      <div className="field"><label>หน่วย</label><div className="select soft"><select value={it.unit} onChange={(e) => set(it.key, "unit", e.target.value)}><option value="">เลือกหน่วย</option>{UNITS.map((v) => <option key={v}>{v}</option>)}</select></div></div>
                      <div className="field"><label>ราคา / หน่วย (THB)</label><input className="input soft" inputMode="decimal" value={it.price} onChange={(e) => set(it.key, "price", e.target.value)} /></div>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16, fontSize: 13, color: "var(--muted)" }}>
                      รวมรายการ<span className="num" style={{ color: "var(--text)" }}>{n(it.qty) * n(it.price) ? fmt(n(it.qty) * n(it.price)) : "—"}</span>
                    </div>
                  </div>
                ))}
              </section>
            </>
          )}
        </div>

        <aside className="q-side">
          <div className="t">ยอดเสนอราคา</div>
          <div className="row">ยอดก่อนส่วนลด<b className="num">{fmt(sub)}</b></div>
          <hr />
          <div className="lbl">ส่วนลด</div>
          <div className="select soft" style={{ width: "100%" }}>
            <select value={discType} onChange={(e) => setDiscType(e.target.value as "AMOUNT" | "PERCENT")}>
              <option value="AMOUNT">จำนวนเงิน (บาท)</option><option value="PERCENT">เปอร์เซ็นต์ (%)</option>
            </select>
          </div>
          <div className="lbl">จำนวนส่วนลด</div>
          <input className="input soft" style={{ height: 50 }} placeholder="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
          <div className="row" style={{ color: "var(--danger)", fontWeight: 700, marginTop: 14 }}>Discount<b className="num" style={{ color: "var(--danger)", fontWeight: 700 }}>{fmt(disc)}</b></div>
          <hr style={{ marginTop: 20 }} />
          <div className="row">รวมก่อน VAT<b className="num">{fmt(pre)}</b></div>
          <div className="row">VAT 7%<b className="num">{fmt(vat)}</b></div>
          <div className="q-total"><small>รวมทั้งสิ้น (THB)</small><div className="num">{fmt(total)}</div></div>
          <div className="small muted" style={{ marginTop: 10 }}>{total ? "" : "Zero Baht Only"}</div>
          <hr style={{ marginTop: 30 }} />
          <div className="lbl">หัก ณ ที่จ่าย</div>
          <div className="select soft" style={{ width: "100%" }}>
            <select value={wht} onChange={(e) => setWht(e.target.value)}>
              <option value="0">ไม่หัก</option><option value="1">1%</option><option value="3">3%</option><option value="5">5%</option>
            </select>
          </div>
          {n(wht) > 0 && (
            <div className="small muted" style={{ marginTop: 8, lineHeight: 1.7 }}>
              ฐานหัก (เฉพาะงานบริการ / งานซ่อม) {fmt(whtBase)} · หัก {fmt(whtAmt)} · สุทธิ {fmt(total - whtAmt)}
              {unclassified && <div style={{ color: "var(--danger)" }}>กรุณาเลือกประเภทงานให้ครบทุกรายการที่มีราคา</div>}
            </div>
          )}
          {msg && <div className="small" role="status" style={{ marginTop: 14, color: msg.ok ? "var(--primary-700)" : "var(--danger)" }}>{msg.text}</div>}
          {canSave ? (
            <>
              <button className="btn" style={{ width: "100%", marginTop: 20, fontWeight: 700 }} disabled={pending} onClick={() => submit("preview")}>
                {pending ? "กำลังบันทึก..." : "ดูใบเสนอราคา"}
              </button>
              <button className="btn primary" style={{ width: "100%", marginTop: 12, height: 48 }} disabled={pending} onClick={() => submit("print")}>
                {loading ? "กำลังสร้าง PDF..." : "พิมพ์ / บันทึก PDF"}
              </button>
              <div className="small muted" style={{ textAlign: "center", marginTop: 10 }}>ทั้งสองปุ่มบันทึกลงฐานข้อมูลก่อน · พิมพ์ / บันทึก PDF จะเก็บไฟล์ PDF แล้วไปหน้ารายการใบเสนอราคา</div>
            </>
          ) : (
            <>
              {id && (
                <a className="btn" style={{ width: "100%", marginTop: 20, fontWeight: 700 }} href={`/control-company/print/quotations/${id}?preview=1`} target="_blank" rel="noreferrer">
                  ดูใบเสนอราคา (ฉบับที่บันทึกไว้)
                </a>
              )}
              <div className="small muted" style={{ textAlign: "center", marginTop: 10 }}>
                {id ? "ไม่มีสิทธิ์แก้ไขใบเสนอราคา — ดูได้อย่างเดียว" : "ไม่มีสิทธิ์เพิ่มใบเสนอราคา"}
              </div>
            </>
          )}
        </aside>
      </div>
      <div className="footer-note" style={{ margin: "30px -32px 0", padding: "20px 0 20px" }}>Absolute Design and Service Co., Ltd.</div>
    </div>
  );
}
