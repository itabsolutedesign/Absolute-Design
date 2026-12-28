// ระบบฟิลด์สำหรับเนื้อหาหน้าเว็บที่แก้ไขได้จากหลังบ้าน
//
// แต่ละหน้ากำหนด "schema" ด้วยฟังก์ชันด้านล่าง (text, textarea, image, select, group, list)
// - ค่าเริ่มต้นอยู่ใน schema (ข้อความจากต้นแบบ) ถ้ายังไม่ได้แก้ในหลังบ้านจะใช้ค่านี้
// - ค่าที่แก้แล้วเก็บในตาราง site_pages เป็น JSON รูปแบบเดียวกับ schema
//   ข้อความเก็บเป็น { th, en }, รูปและตัวเลือกเก็บเป็นข้อความเดียว (ใช้ร่วมกันทั้ง 2 ภาษา)
// - resolve() แปลงเป็นข้อความตามภาษาที่ขอ ให้หน้าเว็บใช้ได้ทันที (มี type ครบ)
import type { Locale } from "@/lib/i18n";

export type Loc = { th: string; en: string };

type Base = { label: string; help?: string };
// noFallback: ภาษาอังกฤษว่าง = ว่างจริง (ไม่ใช้ข้อความภาษาไทยแทน) — เช่น ส่วนหัวข้อที่ภาษาอังกฤษเรียงคำต่างจากไทย
export type TextField = Base & { type: "text"; default: Loc; max: number; noFallback?: boolean };
export type TextareaField = Base & { type: "textarea"; default: Loc; max: number; rows?: number };
export type ImageField = Base & { type: "image"; default: string };
export type SelectField<V extends string = string> = Base & {
  type: "select";
  default: V;
  options: readonly { value: V; label: string }[];
};
export type GroupField<F extends Fields = Fields> = Base & { type: "group"; fields: F };
export type ListField<F extends Fields = Fields> = Base & {
  type: "list";
  fields: F;
  itemLabel: string;
  default: Stored<F>[];
  min?: number;
  max?: number;
};

export type Field = TextField | TextareaField | ImageField | SelectField | GroupField | ListField;
export type Fields = { [key: string]: Field };

// ───────── ตัวช่วยสร้าง schema ─────────

export const text = (label: string, th: string, en: string, opts: { max?: number; help?: string; noFallback?: boolean } = {}): TextField => ({
  type: "text",
  label,
  default: { th, en },
  max: opts.max ?? 200,
  ...(opts.noFallback ? { noFallback: true } : {}),
  help: opts.help,
});

export const textarea = (
  label: string,
  th: string,
  en: string,
  opts: { max?: number; rows?: number; help?: string } = {}
): TextareaField => ({
  type: "textarea",
  label,
  default: { th, en },
  max: opts.max ?? 2000,
  rows: opts.rows,
  help: opts.help,
});

export const image = (label: string, src: string, help?: string): ImageField => ({ type: "image", label, default: src, help });

export const select = <V extends string>(
  label: string,
  options: readonly { value: V; label: string }[],
  def: V
): SelectField<V> => ({ type: "select", label, options, default: def });

export const group = <F extends Fields>(label: string, fields: F, help?: string): GroupField<F> => ({
  type: "group",
  label,
  fields,
  help,
});

export const list = <F extends Fields>(
  label: string,
  itemLabel: string,
  fields: F,
  items: Stored<F>[],
  opts: { min?: number; max?: number; help?: string } = {}
): ListField<F> => ({ type: "list", label, itemLabel, fields, default: items, ...opts });

// ───────── type ของค่าที่เก็บ / ค่าที่ใช้แสดงผล ─────────

export type StoredOf<F> = F extends TextField | TextareaField
  ? Loc
  : F extends ImageField
    ? string
    : F extends SelectField<infer V>
      ? V
      : F extends GroupField<infer G>
        ? Stored<G>
        : F extends ListField<infer L>
          ? Stored<L>[]
          : never;
export type Stored<F extends Fields> = { [K in keyof F]: StoredOf<F[K]> };

export type ResolvedOf<F> = F extends TextField | TextareaField | ImageField
  ? string
  : F extends SelectField<infer V>
    ? V
    : F extends GroupField<infer G>
      ? Resolved<G>
      : F extends ListField<infer L>
        ? Resolved<L>[]
        : never;
export type Resolved<F extends Fields> = { [K in keyof F]: ResolvedOf<F[K]> };

// ───────── ค่าเริ่มต้น / ตรวจและทำความสะอาดข้อมูล / แปลงตามภาษา ─────────

export function defaults<F extends Fields>(fields: F): Stored<F> {
  const out: Record<string, unknown> = {};
  for (const [k, f] of Object.entries(fields)) out[k] = fieldDefault(f);
  return out as Stored<F>;
}

function fieldDefault(f: Field): unknown {
  switch (f.type) {
    case "text":
    case "textarea":
      return { ...f.default };
    case "image":
    case "select":
      return f.default;
    case "group":
      return defaults(f.fields);
    case "list":
      return f.default.map((item) => sanitize(f.fields, item));
  }
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

// URL รูปที่ยอมรับ: ไฟล์ในเว็บ (/site/..., /media/...) หรือ https
const SAFE_IMAGE = /^(\/(site|media)\/[\w\-./]+|https:\/\/[^\s"'<>]+)$/;

// รับค่าจากหลังบ้าน (เชื่อไม่ได้) แล้วคืนเฉพาะค่าที่ตรง schema ค่าที่ผิดใช้ค่าเริ่มต้น
export function sanitize<F extends Fields>(fields: F, input: unknown): Stored<F> {
  const src = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const out: Record<string, unknown> = {};
  for (const [k, f] of Object.entries(fields)) out[k] = sanitizeField(f, src[k]);
  return out as Stored<F>;
}

function sanitizeField(f: Field, v: unknown): unknown {
  switch (f.type) {
    case "text":
    case "textarea": {
      if (!v || typeof v !== "object") return { ...f.default };
      const o = v as Record<string, unknown>;
      const clean = (s: string) => (f.type === "text" ? s.replace(/[\r\n]+/g, " ") : s.replace(/\r\n/g, "\n"));
      return { th: clean(str(o.th, f.max)), en: clean(str(o.en, f.max)) };
    }
    case "image":
      return typeof v === "string" && (v === "" || SAFE_IMAGE.test(v)) ? v : f.default;
    case "select":
      return f.options.some((o) => o.value === v) ? v : f.default;
    case "group":
      return sanitize(f.fields, v);
    case "list": {
      if (!Array.isArray(v)) return fieldDefault(f);
      const items = v.slice(0, f.max ?? 50).map((item) => sanitize(f.fields, item));
      return items;
    }
  }
}

// ข้อความว่างในภาษาอังกฤษ = ใช้ภาษาไทยแทน
export function resolve<F extends Fields>(fields: F, stored: Stored<F>, locale: Locale): Resolved<F> {
  const out: Record<string, unknown> = {};
  const s = stored as Record<string, unknown>;
  for (const [k, f] of Object.entries(fields)) out[k] = resolveField(f, s[k], locale);
  return out as Resolved<F>;
}

function resolveField(f: Field, v: unknown, locale: Locale): unknown {
  switch (f.type) {
    case "text":
    case "textarea": {
      const o = v as Loc;
      if (locale === "en" && f.type === "text" && f.noFallback) return o.en;
      return locale === "en" && o.en.trim() ? o.en : o.th;
    }
    case "image":
    case "select":
      return v;
    case "group":
      return resolve(f.fields, v as Stored<Fields>, locale);
    case "list":
      return (v as Stored<Fields>[]).map((item) => resolve(f.fields, item, locale));
  }
}

// แยกข้อความหลายบรรทัดเป็นรายการ (ใช้กับช่องที่แสดงเป็นหลายบรรทัด/หลายข้อ)
export const lines = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
