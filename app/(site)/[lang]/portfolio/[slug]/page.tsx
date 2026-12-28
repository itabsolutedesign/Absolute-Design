import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LOCALES, isLocale } from "@/lib/i18n";
import { getSitePage } from "@/lib/cms/store";
import { getWork, workSlugs } from "@/lib/site/works";
import { cleanSlug, workExists } from "@/lib/site/slug-guard";
import WorkDetail from "@/components/site/WorkDetail";

// รายละเอียดผลงาน: ข้อมูลผลงานจัดการที่หลังบ้าน > เว็บไซต์ > รายการผลงาน
// ป้าย/หัวข้อ แก้ได้ที่ เว็บไซต์ > ผลงาน > หน้ารายละเอียดผลงาน
type Props = PageProps<"/[lang]/portfolio/[slug]">;

export async function generateStaticParams() {
  const slugs = await workSlugs();
  // ต้องมีอย่างน้อย 1 ค่า (cacheComponents) — slug ที่ไม่มีจริงจะแสดงหน้า 404
  const list = slugs.length ? slugs : ["_"];
  return LOCALES.flatMap((lang) => list.map((slug) => ({ lang, slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const s = cleanSlug(slug);
  if (!isLocale(lang) || !s) return {};
  const work = await getWork(lang, s);
  if (!work) return {};
  const { seo } = await getSitePage("portfolio", lang);
  const name = work.title.replace(/\s*\n\s*/g, " ");
  return {
    title: `${name} | ${seo.title.split("|").pop()?.trim() ?? ""}`,
    description: work.description.slice(0, 200),
    openGraph: work.coverUrl ? { images: [work.coverUrl] } : undefined,
  };
}

// slug ที่เพิ่มหลัง build (ยังไม่มีหน้าที่สร้างไว้ล่วงหน้า) จะถูกสร้างตอนมีคนเปิดครั้งแรก
// ต้องอ่าน params ภายใน <Suspense> ไม่งั้นหน้าใหม่จะได้ 404 จนกว่าจะ build ใหม่
export default function WorkPage({ params }: Props) {
  return (
    <Suspense fallback={null}>
      <WorkPageContent params={params} />
    </Suspense>
  );
}

async function WorkPageContent({ params }: { params: Props["params"] }) {
  const { lang, slug } = await params;
  const s = cleanSlug(slug);
  if (!isLocale(lang) || !s) notFound(); // slug ผิดรูปแบบ → 404 ทันที ไม่แตะฐานข้อมูล
  const page = await getSitePage("portfolio", lang);
  let work = await getWork(lang, s);
  if (!work) {
    // ไม่เจอในแคช (เช่น เพิ่งเพิ่ม/เปลี่ยน slug) → ตรวจว่ามีจริงแบบถูก ๆ ก่อน แล้วจึงอ่านจากฐานข้อมูลตรง
    await connection();
    if (!(await workExists(s))) notFound();
    work = await getWork(lang, s, true);
  }
  if (!work) notFound();
  return <WorkDetail lang={lang} page={page} work={work} />;
}
