// ผลงาน (Portfolio): ชนิดข้อมูลและการตรวจข้อมูล ใช้ร่วมกันทั้งหลังบ้านและ API

// หมวดผลงานตาม Demo V148 — หน้าเว็บมีปุ่ม "งานทั้งหมด" + 5 หมวด (FILTER_CATEGORIES)
// training (อบรม) เลือกได้ในหลังบ้าน แต่แสดงเฉพาะใน "งานทั้งหมด" ไม่มีปุ่มหมวดแยก
export type WorkCategory = "onsite" | "mechanical" | "upgrade" | "repair" | "inspection" | "training";
export const WORK_CATEGORIES: { value: WorkCategory; label: string }[] = [
  { value: "onsite", label: "งานบริการหน้างาน" },
  { value: "mechanical", label: "งานเครื่องกล" },
  { value: "upgrade", label: "งานปรับปรุงและอัปเกรด" },
  { value: "repair", label: "งานซ่อมอุปกรณ์" },
  { value: "inspection", label: "งานตรวจเช็กและทดสอบ" },
  { value: "training", label: "งานอบรม (แสดงเฉพาะใน งานทั้งหมด)" },
];
/** ปุ่มหมวดบนหน้าเว็บ (ต่อจาก "งานทั้งหมด") เรียงตามแบบ */
export const FILTER_CATEGORIES = ["onsite", "mechanical", "upgrade", "repair", "inspection"] as const satisfies readonly WorkCategory[];
const isCategory = (v: unknown): v is WorkCategory => WORK_CATEGORIES.some((c) => c.value === v);

export type WorkPhoto = { src: string; caption: string; captionEn: string };
/** คลิป: src = คลิปเต็ม (หน้ารายละเอียด), preview = คลิปสั้นสำหรับแกลเลอรี, poster = รูปปก */
export type WorkVideo = { src: string; preview: string; poster: string; caption: string; captionEn: string };

export type Work = {
  id: string;
  slug: string;
  category: WorkCategory;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  outcome: string;
  outcomeEn: string;
  machine: string;
  machineEn: string;
  coverUrl: string;
  beforeUrl: string;
  afterUrl: string;
  photos: WorkPhoto[];
  videos: WorkVideo[];
  isPublished: boolean;
  sortOrder: number;
  showOnHome: boolean;
  homeOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type WorkInput = Omit<Work, "id" | "createdAt" | "updatedAt">;

type Result<T> = { ok: true; data: T } | { ok: false; message: string };

// รูปที่ยอมรับ: ไฟล์ในเว็บ (/site/..., /media/...) หรือลิงก์ https
export const SAFE_IMAGE = /^(\/(site|media)\/[\w\-./]+|https:\/\/[^\s"'<>]+)$/;
// คลิป: ไฟล์ในเว็บ (/site/..., /media/...) หรือลิงก์ https เหมือนรูป
export const SAFE_VIDEO = SAFE_IMAGE;
const SLUG = /^[a-z0-9฀-๿]+(?:-[a-z0-9฀-๿]+)*$/;

export function slugifyWork(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9฀-๿]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

const s = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const img = (v: unknown) => {
  const x = String(v ?? "").trim();
  return x === "" || SAFE_IMAGE.test(x) ? x : null;
};

export function sanitizePhotos(v: unknown): WorkPhoto[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 30)
    .map((p) => (p && typeof p === "object" ? (p as Record<string, unknown>) : {}))
    .map((p) => ({ src: img(p.src) ?? "", caption: s(p.caption, 200), captionEn: s(p.captionEn, 200) }))
    .filter((p) => p.src);
}

export function sanitizeVideos(v: unknown): WorkVideo[] {
  if (!Array.isArray(v)) return [];
  const url = (x: unknown) => {
    const u = String(x ?? "").trim();
    return u && SAFE_VIDEO.test(u) ? u : "";
  };
  return v
    .slice(0, 12)
    .map((p) => (p && typeof p === "object" ? (p as Record<string, unknown>) : {}))
    .map((p) => ({ src: url(p.src), preview: url(p.preview), poster: img(p.poster) ?? "", caption: s(p.caption, 200), captionEn: s(p.captionEn, 200) }))
    .filter((p) => p.src);
}

// ตรวจก่อนเผยแพร่ (ใช้ตอนสร้างแบบเผยแพร่ทันที หรือเปลี่ยนจากร่าง → เผยแพร่)
// ผลงานที่เผยแพร่อยู่แล้วแก้ไขได้ตามปกติ ไม่ถูกบังคับย้อนหลัง
export function publishProblem(d: WorkInput): string | null {
  if (!d.titleEn.trim()) return "ก่อนเผยแพร่ กรุณากรอกชื่อผลงานภาษาอังกฤษ (หน้า /en จะได้ไม่แสดงชื่อภาษาไทย)";
  if (!d.description.trim()) return "ก่อนเผยแพร่ กรุณากรอกรายละเอียดงาน (ไทย)";
  return null;
}

export function parseWorkInput(body: Record<string, unknown>): Result<WorkInput> {
  const title = s(body.title, 300);
  const titleEn = s(body.titleEn, 300);
  const slug = (s(body.slug, 80) || slugifyWork(titleEn || title)).toLowerCase();
  const category = isCategory(body.category) ? body.category : body.category === "control" ? "upgrade" : null;
  const images = ["coverUrl", "beforeUrl", "afterUrl"].map((k) => img(body[k]));
  const sortOrder = Number(body.sortOrder ?? 0);

  if (!title) return { ok: false, message: "กรุณากรอกชื่อผลงาน (ไทย)" };
  if (!category) return { ok: false, message: "กรุณาเลือกหมวดงาน" };
  if (!slug || !SLUG.test(slug)) return { ok: false, message: "ลิงก์ (slug) ใช้ได้เฉพาะ a–z, 0–9, ภาษาไทย และขีด (-)" };
  if (images.some((x) => x === null)) return { ok: false, message: "ลิงก์รูปไม่ถูกต้อง" };
  if (Boolean(images[1]) !== Boolean(images[2]))
    return { ok: false, message: "รูปเทียบก่อน–หลัง ต้องมีทั้งรูปก่อนและรูปหลัง (หรือว่างทั้งคู่)" };
  if (!Number.isInteger(sortOrder) || Math.abs(sortOrder) > 100000) return { ok: false, message: "ลำดับต้องเป็นจำนวนเต็ม" };
  const homeOrder = Number(body.homeOrder ?? 0);
  if (!Number.isInteger(homeOrder) || Math.abs(homeOrder) > 100000) return { ok: false, message: "ลำดับหน้าแรกต้องเป็นจำนวนเต็ม" };

  const photos = sanitizePhotos(body.photos);
  const videos = sanitizeVideos(body.videos);
  if (Array.isArray(body.videos) && videos.length < body.videos.filter((x) => x && (x as Record<string, unknown>).src).length)
    return { ok: false, message: "ลิงก์คลิปไม่ถูกต้อง — ใช้ไฟล์ในเว็บ (/site/... หรือ /media/...) หรือลิงก์ https" };
  const coverUrl = images[0] || photos[0]?.src || videos[0]?.poster || images[2] || "";
  if (!coverUrl) return { ok: false, message: "กรุณาใส่รูปปก รูปผลงาน หรือรูปปกคลิปอย่างน้อย 1 รูป" };

  return {
    ok: true,
    data: {
      slug,
      category,
      title,
      titleEn,
      description: s(body.description, 5000),
      descriptionEn: s(body.descriptionEn, 5000),
      outcome: s(body.outcome, 1000),
      outcomeEn: s(body.outcomeEn, 1000),
      machine: s(body.machine, 200),
      machineEn: s(body.machineEn, 200),
      coverUrl,
      beforeUrl: images[1] ?? "",
      afterUrl: images[2] ?? "",
      photos,
      videos,
      isPublished: body.isPublished !== false,
      sortOrder,
      showOnHome: body.showOnHome === true,
      homeOrder,
    },
  };
}
