"use client";
import { useEffect, useRef, useState } from "react";

const TH_MONTH = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const TH_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const pad = (n: number) => String(n).padStart(2, "0");
const toIso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parse = (v?: string | null) => {
  const m = v && /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
};
/** 29 พ.ย. 2569 */
export const thLabel = (v?: string | null) => {
  const p = parse(v);
  return p ? `${p.d} ${TH_SHORT[p.m]} ${p.y + 543}` : "";
};

/** popup ปฏิทิน: วางแบบ fixed ตามตำแหน่งปุ่ม (ไม่ถูกตัดในกล่องที่เลื่อนได้) เปิดขึ้นบนถ้าด้านล่างไม่พอ */
function usePopup() {
  const [open, setOpenState] = useState(false);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const ref = useRef<HTMLDivElement>(null);
  const place = () => {
    if (!ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const h = 360, w = 300;
    const up = window.innerHeight - r.bottom < h && r.top > h;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    setPos({ position: "fixed", left, ...(up ? { bottom: window.innerHeight - r.top + 6, top: "auto" } : { top: r.bottom + 6 }) });
  };
  const setOpen = (v: boolean) => { if (v) place(); setOpenState(v); };
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpenState(false);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpenState(false); } };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc, true);
    window.addEventListener("scroll", place, true); // เลื่อนหน้า/กล่อง = ปฏิทินตามช่องไป
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc, true);
      window.removeEventListener("scroll", place, true); window.removeEventListener("resize", place);
    };
  }, [open]);
  return { open, setOpen, ref, pos };
}

/** เลือกวันที่ด้วยการคลิกปฏิทิน (แสดงเดือนไทย / ปี พ.ศ.) — ส่งค่า yyyy-mm-dd ผ่าน hidden input */
export function DatePicker({
  name, value, defaultValue, onChange, id, placeholder = "เลือกวันที่", className = "input", style, clearable = true,
}: {
  name?: string; value?: string; defaultValue?: string | null; onChange?: (v: string) => void; id?: string;
  placeholder?: string; className?: string; style?: React.CSSProperties; clearable?: boolean;
}) {
  const [inner, setInner] = useState(defaultValue ?? "");
  const v = value ?? inner;
  const set = (nv: string) => { setInner(nv); onChange?.(nv); };
  const today = new Date();
  const cur = parse(v);
  const [view, setView] = useState({ y: cur?.y ?? today.getFullYear(), m: cur?.m ?? today.getMonth() });
  const { open, setOpen, ref, pos } = usePopup();

  const first = new Date(view.y, view.m, 1).getDay();
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const move = (dm: number) => setView(({ y, m }) => { const d = new Date(y, m + dm, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const isToday = (d: number) => d === today.getDate() && view.m === today.getMonth() && view.y === today.getFullYear();

  return (
    <div className="picker" ref={ref}>
      {name && <input type="hidden" name={name} value={v} />}
      <button type="button" id={id} className={`${className} picker-btn`} style={style} aria-haspopup="dialog" aria-expanded={open}
        onClick={() => { if (cur) setView({ y: cur.y, m: cur.m }); setOpen(!open); }}>
        <span className={v ? "" : "ph"}>{v ? thLabel(v) : placeholder}</span>
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
      </button>
      {open && (
        <div className="cal" role="dialog" aria-label="เลือกวันที่" style={pos}>
          <div className="cal-head">
            <button type="button" onClick={() => move(-12)} aria-label="ปีก่อน">«</button>
            <button type="button" onClick={() => move(-1)} aria-label="เดือนก่อน">‹</button>
            <b>{TH_MONTH[view.m]} {view.y + 543}</b>
            <button type="button" onClick={() => move(1)} aria-label="เดือนถัดไป">›</button>
            <button type="button" onClick={() => move(12)} aria-label="ปีถัดไป">»</button>
          </div>
          <div className="cal-grid">
            {DOW.map((d) => <span key={d} className="dow">{d}</span>)}
            {cells.map((d, i) => d == null ? <span key={`e${i}`} /> : (
              <button type="button" key={d}
                className={`${cur && cur.y === view.y && cur.m === view.m && cur.d === d ? "on" : ""} ${isToday(d) ? "today" : ""}`}
                onClick={() => { set(toIso(view.y, view.m, d)); setOpen(false); }}>{d}</button>
            ))}
          </div>
          <div className="cal-foot">
            <button type="button" onClick={() => { set(toIso(today.getFullYear(), today.getMonth(), today.getDate())); setOpen(false); }}>วันนี้</button>
            {clearable && <button type="button" onClick={() => { set(""); setOpen(false); }}>ล้าง</button>}
          </div>
        </div>
      )}
    </div>
  );
}

/** เลือกช่วงวันที่ของเดือน (เช่น รอบวางบิล 28-30) ด้วยการคลิก — คลิกวันเริ่ม แล้วคลิกวันสิ้นสุด */
export function DayRangePicker({ name, defaultValue, id }: { name: string; defaultValue?: string | null; id?: string }) {
  const parseR = (s?: string | null) => {
    const m = s && /^(\d{1,2})(?:\s*-\s*(\d{1,2}))?$/.exec(s.trim());
    return m ? { a: +m[1], b: m[2] ? +m[2] : +m[1] } : null;
  };
  const [r, setR] = useState(parseR(defaultValue));
  const [picking, setPicking] = useState<number | null>(null);
  const { open, setOpen, ref, pos } = usePopup();
  const value = r ? (r.a === r.b ? String(r.a) : `${r.a}-${r.b}`) : (defaultValue && !parseR(defaultValue) ? defaultValue : "");
  const inRange = (d: number) => {
    if (picking != null) return d === picking;
    if (!r) return false;
    return r.a <= r.b ? d >= r.a && d <= r.b : d >= r.a || d <= r.b; // ข้ามสิ้นเดือน เช่น 28-5
  };
  const click = (d: number) => {
    if (picking == null) { setPicking(d); return; }
    setR({ a: picking, b: d }); setPicking(null); setOpen(false);
  };
  return (
    <div className="picker" ref={ref}>
      <input type="hidden" name={name} value={value} />
      <button type="button" id={id} className="input picker-btn" aria-haspopup="dialog" aria-expanded={open} onClick={() => { setPicking(null); setOpen(!open); }}>
        <span className={value ? "" : "ph"}>{value ? `วันที่ ${value.replace("-", " – ")} ของทุกเดือน` : "คลิกเลือกวัน"}</span>
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
      </button>
      {open && (
        <div className="cal" role="dialog" aria-label="เลือกช่วงวัน" style={pos}>
          <div className="cal-head"><b>{picking == null ? "คลิกวันเริ่มต้น" : `เริ่มวันที่ ${picking} — คลิกวันสิ้นสุด`}</b></div>
          <div className="cal-grid">
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <button type="button" key={d} className={inRange(d) ? "on" : ""} onClick={() => click(d)}>{d}</button>
            ))}
          </div>
          <div className="cal-foot">
            <span className="small muted">คลิกวันเดียวกันสองครั้ง = วันเดียว</span>
            <button type="button" onClick={() => { setR(null); setPicking(null); setOpen(false); }}>ล้าง</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** อัปโหลดโลโก้: ย่อขนาด + (เลือกได้) ทำพื้นหลังสีขาว แล้วเก็บเป็น data URL */
export function LogoInput({ name, defaultValue, id }: { name: string; defaultValue?: string | null; id?: string }) {
  const [src, setSrc] = useState(defaultValue ?? "");
  const [white, setWhite] = useState(true);
  const [raw, setRaw] = useState<string | null>(null);
  const [err, setErr] = useState("");

  const render = (dataUrl: string, flatten: boolean) => new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const max = 320, s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const ctx = c.getContext("2d")!;
      if (flatten) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL(flatten ? "image/jpeg" : "image/png", 0.9));
    };
    img.onerror = () => reject(new Error("อ่านรูปไม่ได้"));
    img.src = dataUrl;
  });

  const onFile = (f?: File) => {
    setErr("");
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return setErr("รองรับเฉพาะ PNG, JPG, WebP");
    if (f.size > 5 * 1024 * 1024) return setErr("ไฟล์ใหญ่เกิน 5MB");
    const fr = new FileReader();
    fr.onload = async () => { const d = String(fr.result); setRaw(d); setSrc(await render(d, white)); };
    fr.readAsDataURL(f);
  };

  return (
    <div className="logo-in">
      <input type="hidden" name={name} value={src} />
      <input id={id} type="file" className="input" accept="image/png,image/jpeg,image/webp" style={{ paddingTop: 10 }} onChange={(e) => onFile(e.target.files?.[0])} />
      <div className="logo-preview">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src ? <img src={src} alt="ตัวอย่างโลโก้ลูกค้า" /> : <span className="muted small">ยังไม่มีโลโก้</span>}
      </div>
      <button type="button" className="btn sm" style={{ width: "100%" }} disabled={!src} onClick={() => { setSrc(""); setRaw(null); }}>ลบรูป / Remove logo</button>
      <label className="mcheck" style={{ marginTop: 8 }}>
        <input type="checkbox" checked={white} onChange={async (e) => { setWhite(e.target.checked); if (raw) setSrc(await render(raw, e.target.checked)); }} /> ปรับพื้นหลังเป็นสีขาว
      </label>
      <small className="muted">PNG, JPG, WebP · ปรับขนาดและพื้นสีเรียบอัตโนมัติ · ตรวจตัวอย่างก่อนบันทึก</small>
      {err && <div className="merror">{err}</div>}
    </div>
  );
}

/** รูปสินค้าหลายรูป: ย่อรูปในเบราว์เซอร์ (ด้านยาวสุด 1200px, JPEG พื้นขาว, ไม่เกิน ~600KB ต่อรูป)
 *  ส่งเป็นช่อง hidden ชื่อเดียวกันหลายช่องตามลำดับ (รูปแรก = รูปหลัก) · URL เดิมที่ส่งกลับไป = คงรูปเดิม
 *  defaultValue = JSON รายการ URL (หรือ URL เดียว) */
export function PhotoInput({ name, defaultValue, id, max = 8 }: { name: string; defaultValue?: string | null; id?: string; max?: number }) {
  const parse = (v?: string | null): string[] => {
    if (!v) return [];
    try { const a: unknown = JSON.parse(v); return Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : [v]; } catch { return [v]; }
  };
  const [srcs, setSrcs] = useState<string[]>(() => parse(defaultValue));
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState("");
  const LIMIT = 600_000;

  const encode = (file: File) => new Promise<string>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const big = 1200, s = Math.min(1, big / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      let q = 0.85, out = c.toDataURL("image/jpeg", q);
      while (out.length > LIMIT && q > 0.4) { q -= 0.1; out = c.toDataURL("image/jpeg", q); }
      if (out.length > LIMIT) return reject(new Error(`${file.name}: รูปใหญ่เกินไป`));
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`${file.name}: อ่านรูปไม่ได้`)); };
    img.src = url;
  });

  const onFiles = async (input: HTMLInputElement) => {
    const files = Array.from(input.files ?? []);
    input.value = "";
    setErr("");
    if (!files.length) return;
    const room = max - srcs.length;
    const errs: string[] = [];
    if (files.length > room) errs.push(`เพิ่มได้อีก ${Math.max(0, room)} รูป (สูงสุด ${max} รูป)`);
    const ok = files.slice(0, Math.max(0, room)).filter((f) => {
      if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { errs.push(`${f.name}: รองรับเฉพาะ PNG, JPG, WebP`); return false; }
      if (f.size > 15 * 1024 * 1024) { errs.push(`${f.name}: ไฟล์ใหญ่เกิน 15MB`); return false; }
      return true;
    });
    setBusy((b) => b + ok.length);
    for (const f of ok) {
      try { const d = await encode(f); setSrcs((xs) => (xs.length < max ? [...xs, d] : xs)); }
      catch (e) { errs.push((e as Error).message); }
      finally { setBusy((b) => b - 1); }
    }
    if (errs.length) setErr(errs.join(" · "));
  };

  const move = (i: number, d: -1 | 1) => setSrcs((xs) => {
    const j = i + d; if (j < 0 || j >= xs.length) return xs;
    const a = [...xs]; [a[i], a[j]] = [a[j], a[i]]; return a;
  });

  return (
    <div className="logo-in">
      {srcs.map((s, i) => <input key={i} type="hidden" name={name} value={s} />)}
      <div className="photo-grid">
        {srcs.map((s, i) => (
          <div key={i} className="photo-item">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s} alt={`รูปสินค้า ${i + 1}`} />
            {i === 0 && <span className="photo-main">รูปหลัก</span>}
            <div className="photo-act">
              <button type="button" className="btn xs" disabled={i === 0} onClick={() => move(i, -1)} aria-label="เลื่อนไปก่อนหน้า">←</button>
              <button type="button" className="btn xs danger" onClick={() => setSrcs((xs) => xs.filter((_, j) => j !== i))}>ลบ</button>
              <button type="button" className="btn xs" disabled={i === srcs.length - 1} onClick={() => move(i, 1)} aria-label="เลื่อนไปถัดไป">→</button>
            </div>
          </div>
        ))}
        {Array.from({ length: busy }, (_, i) => <div key={`b${i}`} className="photo-item photo-busy"><span className="muted small">กำลังเตรียมรูป...</span></div>)}
        {srcs.length + busy < max && (
          <label className="photo-item photo-add" htmlFor={id}>
            <span>+ เพิ่มรูป</span>
            <small className="muted">{srcs.length}/{max}</small>
          </label>
        )}
      </div>
      <input id={id} type="file" multiple className="sr-only" accept="image/png,image/jpeg,image/webp" onChange={(e) => onFiles(e.currentTarget)} />
      <small className="muted">PNG, JPG, WebP · เลือกได้หลายรูปพร้อมกัน · ย่อขนาดอัตโนมัติ · รูปแรก = รูปหลัก (ใช้ ← → เรียงลำดับ)</small>
      {err && <div className="merror">{err}</div>}
    </div>
  );
}
