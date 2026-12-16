"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { adminFont as plex } from "@/components/admin/font";
import { PAYMENT_LABEL, baht, type Order, type PaymentMethod } from "@/lib/orders";

type ProductOption = { id: string; name: string; price: number; sku: string };
type Line = { key: number; productId: string; name: string; price: string; qty: string };

const inputCls =
  "h-11 w-full rounded-lg border border-[#c4d7d7] bg-white px-3.5 text-[#10292b] placeholder:text-[#8aa0a2] " +
  "focus-visible:border-[#008080] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#008080]/30";
const labelCls = "mb-1.5 block text-sm font-medium text-[#33494b]";

let seq = 0;
const newLine = (): Line => ({ key: ++seq, productId: "", name: "", price: "", qty: "1" });

/** กล่องเพิ่มคำสั่งซื้อ (สำหรับลูกค้าที่สั่งทางโทรศัพท์ / LINE / หน้าร้าน) */
export default function OrderCreateDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (o: Order) => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("bank_transfer");
  const [fee, setFee] = useState("0");
  const [lines, setLines] = useState<Line[]>(() => [newLine()]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const firstRef = useRef<HTMLInputElement>(null);

  // รายการสินค้าบนเว็บ (ไม่มีสิทธิ์ดูสินค้า = พิมพ์ชื่อ/ราคาเอง)
  useEffect(() => {
    firstRef.current?.focus();
    fetch("/api/admin/products")
      .then((r) => (r.ok ? r.json() : []))
      .then((xs: ProductOption[]) => setProducts(Array.isArray(xs) ? xs : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const setLine = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const pickProduct = (key: number, id: string) => {
    const p = products.find((x) => x.id === id);
    setLine(key, p ? { productId: p.id, name: p.name, price: String(p.price) } : { productId: "" });
  };

  const total = useMemo(
    () => lines.reduce((a, l) => a + (Number(l.price) || 0) * (Number(l.qty) || 0), 0) + (Number(fee) || 0),
    [lines, fee]
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: { name, phone, address },
          paymentMethod: payment,
          shippingFee: Number(fee || 0),
          items: lines.map((l) => ({ productId: l.productId || undefined, name: l.name, price: Number(l.price), qty: Number(l.qty) })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.message ?? "บันทึกไม่สำเร็จ");
      onCreated(data as Order);
    } catch {
      setError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label="ปิดหน้าต่าง" onClick={() => !busy && onClose()} className="absolute inset-0 bg-black/50" />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-new-title"
        onSubmit={submit}
        className={`${plex.className} absolute inset-y-0 right-0 flex w-full max-w-2xl flex-col bg-white text-[#10292b]`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#d4e3e3] px-6 py-4">
          <h2 id="order-new-title" className="text-xl font-semibold">เพิ่มคำสั่งซื้อ</h2>
          <button type="button" onClick={onClose} disabled={busy} className="h-9 rounded-lg px-3 text-sm text-[#53696b] hover:bg-[#eef5f5]">
            ปิด
          </button>
        </div>

        <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
          <section className="space-y-4">
            <h3 className="font-semibold">ลูกค้า</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="o-name" className={labelCls}>ชื่อลูกค้า *</label>
                <input id="o-name" ref={firstRef} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required />
              </div>
              <div>
                <label htmlFor="o-phone" className={labelCls}>เบอร์โทร *</label>
                <input id="o-phone" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" maxLength={30} required />
              </div>
            </div>
            <div>
              <label htmlFor="o-addr" className={labelCls}>ที่อยู่จัดส่ง *</label>
              <textarea id="o-addr" className={`${inputCls} h-auto py-2.5`} rows={3} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={500} required />
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="font-semibold">สินค้า</h3>
            {lines.map((l, i) => (
              <div key={l.key} className="rounded-xl border border-[#d4e3e3] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm text-[#53696b]">รายการที่ {i + 1}</span>
                  {lines.length > 1 && (
                    <button type="button" className="h-8 rounded px-2 text-sm text-[#b3261e] hover:bg-[#fdecea]" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                      ลบรายการ
                    </button>
                  )}
                </div>
                {products.length > 0 && (
                  <div className="mb-3">
                    <label htmlFor={`o-p-${l.key}`} className={labelCls}>เลือกจากสินค้าบนเว็บ</label>
                    <select id={`o-p-${l.key}`} className={inputCls} value={l.productId} onChange={(e) => pickProduct(l.key, e.target.value)}>
                      <option value="">— พิมพ์ชื่อสินค้าเอง —</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} ({p.sku}) · {baht(p.price)}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-[1fr_9rem_6rem]">
                  <div>
                    <label htmlFor={`o-n-${l.key}`} className={labelCls}>ชื่อสินค้า *</label>
                    <input id={`o-n-${l.key}`} className={inputCls} value={l.name} onChange={(e) => setLine(l.key, { name: e.target.value })} maxLength={200} required />
                  </div>
                  <div>
                    <label htmlFor={`o-pr-${l.key}`} className={labelCls}>ราคา/หน่วย *</label>
                    <input id={`o-pr-${l.key}`} className={inputCls} type="number" min={0} step="0.01" value={l.price} onChange={(e) => setLine(l.key, { price: e.target.value })} required />
                  </div>
                  <div>
                    <label htmlFor={`o-q-${l.key}`} className={labelCls}>จำนวน *</label>
                    <input id={`o-q-${l.key}`} className={inputCls} type="number" min={1} step={1} value={l.qty} onChange={(e) => setLine(l.key, { qty: e.target.value })} required />
                  </div>
                </div>
              </div>
            ))}
            {lines.length < 50 && (
              <button type="button" onClick={() => setLines((ls) => [...ls, newLine()])} className="h-10 rounded-lg border border-dashed border-[#c4d7d7] px-4 text-sm font-medium text-[#008080] hover:bg-[#f3f9f9]">
                + เพิ่มสินค้า
              </button>
            )}
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="o-pay" className={labelCls}>วิธีชำระเงิน *</label>
              <select id="o-pay" className={inputCls} value={payment} onChange={(e) => setPayment(e.target.value as PaymentMethod)}>
                {(Object.keys(PAYMENT_LABEL) as PaymentMethod[]).map((k) => (
                  <option key={k} value={k}>{PAYMENT_LABEL[k]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="o-fee" className={labelCls}>ค่าจัดส่ง</label>
              <input id="o-fee" className={inputCls} type="number" min={0} step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} />
            </div>
          </section>

          {error && (
            <div role="alert" className="rounded-lg border border-[#f2b8b5] bg-[#fdecea] px-3.5 py-3 text-sm text-[#b3261e]">{error}</div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#d4e3e3] px-6 py-4">
          <span className="text-[#53696b]">
            ยอดรวม <strong className="ml-1 text-lg tabular-nums text-[#10292b]">{baht(total)}</strong>
          </span>
          <button
            type="submit"
            disabled={busy}
            className="h-11 rounded-lg bg-[#008080] px-5 font-semibold text-white hover:bg-[#006666] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#008080]/40 disabled:cursor-not-allowed disabled:bg-[#8fc7c7]"
          >
            {busy ? "กำลังบันทึก..." : "บันทึกคำสั่งซื้อ"}
          </button>
        </div>
      </form>
    </div>
  );
}
