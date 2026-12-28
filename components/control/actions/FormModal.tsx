"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Modal from "./Modal";
import { DatePicker, DayRangePicker, LogoInput, PhotoInput } from "./Pickers";
import WhtLinesInput from "./WhtLinesInput";
import DocItemsInput from "./DocItemsInput";
import type { RefOption } from "@/lib/control/doc-calc";

export type ActionResult = { ok: true; message?: string; redirect?: string } | { ok: false; error: string };

export type Field = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "textarea" | "select" | "email" | "checkbox" | "file" | "dayrange" | "image" | "photo" | "whtlines" | "docitems";
  accept?: string;
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  span?: 1 | 2 | 3; // 2 ขึ้นไป = เต็มแถว (กริด 2 คอลัมน์ตามต้นฉบับ)
  hint?: string;
  refOptions?: RefOption[]; // docitems: เอกสารที่เลือกอ้างอิงได้
  refLabel?: string;
};

/** ปุ่ม + ฟอร์มในกล่องป๊อปอัป ส่งข้อมูลไปที่ server action */
export type FormModalProps = {
  title: string;
  subtitle?: string;
  fields: Field[];
  initial?: Record<string, string | number | boolean | null | undefined>;
  action: (fd: FormData) => Promise<ActionResult>;
  submitLabel?: string;
  width?: number;
  hidden?: Record<string, string>;
};

export default function FormModal({
  trigger, triggerClass = "btn", triggerStyle, title, subtitle = "บันทึกลงฐานข้อมูล · มีผลกับทุกคนที่ใช้ระบบ", fields, initial = {}, action, submitLabel = "บันทึกข้อมูล", width = 760, hidden = {},
  open: openProp, onOpenChange,
}: {
  trigger?: React.ReactNode;
  subtitle?: string;
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
  triggerClass?: string;
  triggerStyle?: React.CSSProperties;
  title: string;
  fields: Field[];
  initial?: Record<string, string | number | boolean | null | undefined>;
  action: (fd: FormData) => Promise<ActionResult>;
  submitLabel?: string;
  width?: number;
  hidden?: Record<string, string>;
}) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (v: boolean) => { setOpenState(v); onOpenChange?.(v); };
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    for (const f of fields) if (f.type === "checkbox" && !fd.has(f.name)) fd.set(f.name, "");
    setError("");
    start(async () => {
      const r = await action(fd);
      if (!r.ok) return setError(r.error);
      // ปิด Modal พร้อมกับข้อมูลใหม่: รวมการปิดและการโหลดข้อมูลไว้ใน transition เดียว
      // → Modal ค้างแสดง "กำลังบันทึก" จนตารางได้ข้อมูลใหม่ แล้วปิดพร้อมตารางอัปเดตในจังหวะเดียว (ไม่ต้องกดรีเฟรช)
      start(() => {
        setOpen(false);
        if (r.redirect) router.push(r.redirect);
        else router.refresh();
      });
    });
  };

  const val = (n: string) => (initial[n] == null ? "" : String(initial[n]));

  return (
    <>
      {trigger != null && <button type="button" className={triggerClass} style={triggerStyle} onClick={() => { setError(""); setOpen(true); }}>{trigger}</button>}
      <Modal open={open} onClose={() => setOpen(false)} title={title} width={width}>
        <form onSubmit={submit} noValidate>
          {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          {subtitle && <p className="msub">{subtitle}</p>}
          <div className="mgrid">
            {fields.map((f) => (
              <div key={f.name} className="mfield" style={(f.span ?? 1) >= 2 || f.type === "textarea" ? { gridColumn: "1 / -1" } : undefined}>
                {f.type === "checkbox" ? (
                  <label className="mcheck"><input type="checkbox" name={f.name} value="1" defaultChecked={!!initial[f.name]} /> {f.label}</label>
                ) : (
                  <>
                    <label htmlFor={`f-${f.name}`}>{f.label}{f.required && " *"}</label>
                    {f.type === "textarea" ? (
                      <textarea id={`f-${f.name}`} name={f.name} className="input" defaultValue={val(f.name)} placeholder={f.placeholder} rows={4} />
                    ) : f.type === "select" ? (
                      <div className="select" style={{ width: "100%" }}>
                        <select id={`f-${f.name}`} name={f.name} defaultValue={val(f.name)}>
                          {!f.required && <option value="">—</option>}
                          {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </div>
                    ) : f.type === "date" ? (
                      <DatePicker id={`f-${f.name}`} name={f.name} defaultValue={val(f.name)} placeholder={f.placeholder ?? "คลิกเลือกวันที่"} clearable={!f.required} />
                    ) : f.type === "dayrange" ? (
                      <DayRangePicker id={`f-${f.name}`} name={f.name} defaultValue={val(f.name)} />
                    ) : f.type === "image" ? (
                      <LogoInput id={`f-${f.name}`} name={f.name} defaultValue={val(f.name)} />
                    ) : f.type === "whtlines" ? (
                      <WhtLinesInput id={`f-${f.name}`} name={f.name} defaultValue={val(f.name)} />
                    ) : f.type === "docitems" ? (
                      <DocItemsInput id={`f-${f.name}`} name={f.name} defaultValue={val(f.name)} refOptions={f.refOptions} refLabel={f.refLabel} />
                    ) : f.type === "photo" ? (
                      <PhotoInput id={`f-${f.name}`} name={f.name} defaultValue={val(f.name)} />
                    ) : f.type === "file" ? (
                      <input id={`f-${f.name}`} name={f.name} className="input" type="file" accept={f.accept} style={{ paddingTop: 10 }} />
                    ) : (
                      <input id={`f-${f.name}`} name={f.name} className="input" type={f.type ?? "text"} step={f.type === "number" ? "any" : undefined}
                        defaultValue={val(f.name)} placeholder={f.placeholder} />
                    )}
                  </>
                )}
                {f.hint && <small className="muted">{f.hint}</small>}
              </div>
            ))}
          </div>
          {error && <div className="merror" role="alert">{error}</div>}
          <div className="mform-foot">
            <button type="button" className="btn cancel" onClick={() => setOpen(false)}>ยกเลิก</button>
            <button type="submit" className="btn primary" disabled={pending}>{pending ? "กำลังบันทึก..." : submitLabel}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
