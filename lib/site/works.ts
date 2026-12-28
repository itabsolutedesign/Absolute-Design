import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { pick, type Locale } from "@/lib/i18n";
import { WORKS_TAG, toWork } from "@/lib/repo/works";
import type { WorkCategory } from "@/lib/works";

// ผลงานสำหรับหน้าเว็บ (เฉพาะที่เผยแพร่) แปลตามภาษาแล้ว
export type PublicWork = {
  slug: string;
  category: WorkCategory;
  title: string;
  description: string;
  outcome: string;
  machine: string;
  coverUrl: string;
  beforeUrl: string;
  afterUrl: string;
  photos: { src: string; caption: string }[];
  videos: { src: string; preview: string; poster: string; caption: string }[];
};

async function load() {
  const rows = await prisma.work
    .findMany({ where: { isPublished: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] })
    .catch(() => []);
  return rows.map(toWork);
}

async function published() {
  "use cache";
  cacheTag(WORKS_TAG);
  // อายุแคชสั้น (revalidate 1 นาที) — ผลงานที่ยกเลิกเผยแพร่ต้องหายจากทุก process เร็ว (ดู lib/site/products.ts)
  cacheLife("minutes");
  return load();
}

// fresh = อ่านจากฐานข้อมูลตรง (ใช้เมื่อหา slug ในแคชไม่เจอ เช่น เพิ่งเพิ่มผลงาน)
export async function listWorks(locale: Locale, fresh = false): Promise<PublicWork[]> {
  return (fresh ? await load() : await published()).map((w) => ({
    slug: w.slug,
    category: w.category,
    title: pick(w.title, w.titleEn, locale),
    description: pick(w.description, w.descriptionEn, locale),
    outcome: pick(w.outcome, w.outcomeEn, locale),
    machine: pick(w.machine, w.machineEn, locale),
    coverUrl: w.coverUrl,
    beforeUrl: w.beforeUrl,
    afterUrl: w.afterUrl,
    photos: w.photos.map((p) => ({ src: p.src, caption: pick(p.caption, p.captionEn, locale) })),
    videos: w.videos.map((v) => ({ src: v.src, preview: v.preview, poster: v.poster, caption: pick(v.caption, v.captionEn, locale) })),
  }));
}

export async function getWork(locale: Locale, slug: string, fresh = false) {
  return (await listWorks(locale, fresh)).find((w) => w.slug === slug) ?? null;
}

export async function workSlugs() {
  return (await published()).map((w) => w.slug);
}
