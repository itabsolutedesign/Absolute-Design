import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LOCALES, isLocale } from "@/lib/i18n";
import { lines } from "@/lib/cms/fields";
import { getSitePage } from "@/lib/cms/store";
import { href } from "@/lib/site/dictionary";
import { getWork, workSlugs } from "@/lib/site/works";
import { cleanSlug, workExists } from "@/lib/site/slug-guard";
import BackToWorks from "@/components/site/BackToWorks";
import CaseMedia from "@/components/site/CaseMedia";
import { workCategoryLabel } from "@/lib/site/work-categories";
import SiteMain from "@/components/site/SiteMain";

// รายละเอียดผลงาน: ข้อมูลผลงานจัดการที่หลังบ้าน > เว็บไซต์ > รายการผลงาน
// ป้าย/หัวข้อ แก้ได้ที่ เว็บไซต์ > ผลงาน > หน้ารายละเอียดผลงาน
const c = { "data-astro-cid-53auzzrf": "" };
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
  const t = page.detail;
  const category = workCategoryLabel(page.list, work.category);
  const titleLines = lines(work.title);
  const name = titleLines.join(" ");
  const base = href(lang, "portfolio");

  // ถ้าไม่ได้ใส่รูปเพิ่มเติม ใช้รูปก่อน/หลัง หรือรูปปก เป็นรูปให้เลือก (งานที่มีคลิปไม่ต้องใช้รูปปกซ้ำ)
  const photos = work.photos.length
    ? work.photos
    : work.beforeUrl && work.afterUrl
      ? [
          { src: work.beforeUrl, caption: t.before },
          { src: work.afterUrl, caption: t.after },
        ]
      : work.coverUrl && !work.videos.length
        ? [{ src: work.coverUrl, caption: "" }]
        : [];

  return (
    <SiteMain>
      <section className="case-intro" {...c}>
        <div className="case-container" {...c}>
          <BackToWorks base={base} className="back-link">
            {t.back}
          </BackToWorks>
          <h1 {...c}>
            {titleLines.length > 1
              ? titleLines.map((line, i) => (
                  <span key={i} className="case-title-line" {...c}>
                    {line}
                  </span>
                ))
              : name}
          </h1>
        </div>
      </section>
      <section className="case-body" {...c}>
        <div className="case-container" {...c}>
          <CaseMedia title={name} beforeUrl={work.beforeUrl} afterUrl={work.afterUrl} photos={photos} videos={work.videos} t={t} />
          <div className="case-columns" {...c}>
            <div className="case-story" {...c}>
              {work.description && (
                <>
                  <h2 {...c}>{t.details}</h2>
                  <p className="case-description" {...c}>
                    {work.description}
                  </p>
                </>
              )}
              {work.outcome && (
                <div className="case-outcome" {...c}>
                  <h2 {...c}>{t.outcome}</h2>
                  <p {...c}>{work.outcome}</p>
                </div>
              )}
            </div>
            <aside className="case-sidebar" {...c}>
              <div className="case-info" {...c}>
                <h2 {...c}>{t.info}</h2>
                <dl {...c}>
                  <div {...c}>
                    <dt {...c}>{t.category}</dt>
                    <dd {...c}>{category}</dd>
                  </div>
                  {work.machine && (
                    <div {...c}>
                      <dt {...c}>{t.machine}</dt>
                      <dd {...c}>{work.machine}</dd>
                    </div>
                  )}
                </dl>
              </div>
              <div className="case-contact" {...c}>
                <h2 {...c}>{t.contactTitle}</h2>
                <p {...c}>{t.contactText}</p>
                <Link href={href(lang, "contact")} {...c}>
                  {t.contactButton}
                </Link>
              </div>
            </aside>
          </div>
          <BackToWorks base={base} className="back-link bottom-back">
            {t.back}
          </BackToWorks>
        </div>
      </section>
    </SiteMain>
  );
}
