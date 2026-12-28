"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import Modal from "./Modal";
import FormModal, { type ActionResult, type FormModalProps } from "./FormModal";

export type MenuItem =
  | { label: string; href: string; newTab?: boolean }
  | { label: string; form: FormModalProps }
  | { label: string; run: () => Promise<ActionResult>; confirm?: string; danger?: boolean };

/** ปุ่ม ••• พร้อมเมนู */
export function ActionMenu({ items, label = "•••", className = "btn icon" }: { items: MenuItem[]; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState<Extract<MenuItem, { run: unknown }> | null>(null);
  const [form, setForm] = useState<FormModalProps | null>(null);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const shut = () => setOpen(false);
    document.addEventListener("mousedown", close);
    window.addEventListener("scroll", shut, true);
    return () => { document.removeEventListener("mousedown", close); window.removeEventListener("scroll", shut, true); };
  }, [open]);

  const exec = (it: Extract<MenuItem, { run: unknown }>) => {
    start(async () => {
      const r = await it.run();
      if (!r.ok) { setAsk(null); return setMsg(r.error); }
      // ปิดกล่องยืนยันพร้อมข้อมูลใหม่ (ดู FormModal)
      start(() => {
        setAsk(null);
        if (r.redirect) router.push(r.redirect);
        else router.refresh();
        if (r.message) setMsg(r.message);
      });
    });
  };

  return (
    <div className="menu-wrap" ref={ref}>
      <button type="button" className={className} aria-label="คำสั่ง" aria-expanded={open} onClick={(e) => {
        // วางเมนูตามตำแหน่งจริงบนจอ (ไม่ถูกตัดในตารางที่เลื่อนได้) และเปิดขึ้นด้านบนถ้าที่ด้านล่างไม่พอ
        const r = e.currentTarget.getBoundingClientRect();
        const up = window.innerHeight - r.bottom < items.length * 40 + 24;
        setPos({ position: "fixed", right: window.innerWidth - r.right, ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) });
        setOpen(!open);
      }}>{label}</button>
      {open && (
        <div className="menu" role="menu" style={pos}>
          {items.map((it) => "href" in it ? (
            <a key={it.label} role="menuitem" href={it.href} target={it.newTab ? "_blank" : undefined} onClick={() => setOpen(false)}>{it.label}</a>
          ) : "form" in it ? (
            <button key={it.label} role="menuitem" onClick={() => { setOpen(false); setForm(it.form); }}>{it.label}</button>
          ) : (
            <button key={it.label} role="menuitem" className={it.danger ? "danger" : ""} onClick={() => { setOpen(false); if (it.confirm) setAsk(it); else exec(it); }}>{it.label}</button>
          ))}
        </div>
      )}
      {form && <FormModal {...form} open onOpenChange={(v) => !v && setForm(null)} />}
      <Modal open={!!ask} onClose={() => setAsk(null)} title="ยืนยัน" width={420}
        footer={<>
          <button className="btn" onClick={() => setAsk(null)}>ยกเลิก</button>
          <button className={`btn primary ${ask?.danger ? "danger-fill" : ""}`} disabled={pending} onClick={() => ask && exec(ask)}>{pending ? "กำลังทำ..." : "ยืนยัน"}</button>
        </>}>
        <p style={{ margin: 0, lineHeight: 1.7 }}>{ask?.confirm}</p>
      </Modal>
      <Modal open={!!msg} onClose={() => setMsg("")} title="แจ้งเตือน" width={420} footer={<button className="btn primary" onClick={() => setMsg("")}>ตกลง</button>}>
        <p style={{ margin: 0, lineHeight: 1.7 }}>{msg}</p>
      </Modal>
    </div>
  );
}

/** ปุ่มเดี่ยวที่เรียก action (มีกล่องยืนยันถ้าระบุ confirm) */
export function ActionButton({ label, run, confirm, className = "btn sm", style, danger }: {
  label: React.ReactNode; run: () => Promise<ActionResult>; confirm?: string; className?: string; style?: React.CSSProperties; danger?: boolean;
}) {
  const [ask, setAsk] = useState(false);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const exec = () => start(async () => {
    const r = await run();
    if (!r.ok) { setAsk(false); return setMsg(r.error); }
    // ปิดกล่องยืนยันพร้อมข้อมูลใหม่ (ดู FormModal)
    start(() => {
      setAsk(false);
      if (r.redirect) router.push(r.redirect); else router.refresh();
      if (r.message) setMsg(r.message);
    });
  });
  return (
    <>
      <button type="button" className={className} style={style} disabled={pending} onClick={() => (confirm ? setAsk(true) : exec())}>{label}</button>
      <Modal open={ask} onClose={() => setAsk(false)} title="ยืนยัน" width={420}
        footer={<>
          <button className="btn" onClick={() => setAsk(false)}>ยกเลิก</button>
          <button className={`btn primary ${danger ? "danger-fill" : ""}`} disabled={pending} onClick={exec}>{pending ? "กำลังทำ..." : "ยืนยัน"}</button>
        </>}>
        <p style={{ margin: 0, lineHeight: 1.7 }}>{confirm}</p>
      </Modal>
      <Modal open={!!msg} onClose={() => setMsg("")} title="แจ้งเตือน" width={420} footer={<button className="btn primary" onClick={() => setMsg("")}>ตกลง</button>}>
        <p style={{ margin: 0, lineHeight: 1.7 }}>{msg}</p>
      </Modal>
    </>
  );
}

/** dropdown สถานะที่บันทึกทันทีเมื่อเปลี่ยน */
export function StatusSelect({ value, options, onChange, className = "select soft", width = 238, compact = false }: {
  value: string; options: { value: string; label: string }[]; onChange: (v: string) => Promise<ActionResult>; className?: string; width?: number | string; compact?: boolean;
}) {
  const [v, setV] = useState(value);
  const [pending, start] = useTransition();
  const router = useRouter();
  const tone = /รอ|PENDING|AWAITING|WAITING/.test(v) ? "amber" : /CANCEL|DRAFT/.test(v) ? "gray" : "";
  return (
    <div className={compact ? `status-sel ${tone}` : className} style={{ width, opacity: pending ? 0.6 : 1 }}>
      <select value={v} disabled={pending} aria-label="สถานะ" onChange={(e) => {
        const nv = e.target.value, old = v;
        setV(nv);
        start(async () => {
          const r = await onChange(nv);
          if (!r.ok) { setV(old); alert(r.error); return; }
          start(() => router.refresh()); // ค้างสถานะ "กำลังบันทึก" จนข้อมูลทั้งหน้าอัปเดต
        });
      }}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

/** ปุ่มเปิดกล่องแสดงข้อมูล (อ่านอย่างเดียว) */
export function ViewModal({ trigger, title, children, className = "btn sm", style, width = 760 }: {
  trigger: React.ReactNode; title: string; children: React.ReactNode; className?: string; style?: React.CSSProperties; width?: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} style={style} onClick={() => setOpen(true)}>{trigger}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} width={width} footer={<button className="btn" onClick={() => setOpen(false)}>ปิด</button>}>
        {children}
      </Modal>
    </>
  );
}
