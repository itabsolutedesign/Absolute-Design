import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { getSitePage } from "@/lib/cms/store";
import { href } from "@/lib/site/dictionary";
import { listWorks } from "@/lib/site/works";
import PortfolioGallery from "@/components/site/PortfolioGallery";
import SiteMain from "@/components/site/SiteMain";
import WorkCollage from "@/components/site/WorkCollage";

// ผลงาน: ข้อความแก้ได้ที่หลังบ้าน > เว็บไซต์ > ผลงาน, รายการผลงานจัดการที่ เว็บไซต์ > รายการผลงาน
// ไทยและอังกฤษใช้รายการผลงานชุดเดียวกัน (listWorks) และตัวกรองเดียวกัน
const c = { "data-astro-cid-dg5c2hnf": "" };

export async function generateMetadata({ params }: PageProps<"/[lang]/portfolio">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const { seo } = await getSitePage("portfolio", lang);
  return { title: seo.title, description: seo.description, alternates: { languages: { th: "/th/portfolio", en: "/en/portfolio" } } };
}

export default async function PortfolioPage({ params }: PageProps<"/[lang]/portfolio">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const [t, works] = await Promise.all([getSitePage("portfolio", lang), listWorks(lang)]);

  return (
    <SiteMain>
      <section className="site-cover relative overflow-hidden bg-slate-50 py-12 sm:py-16" {...c}>
        <WorkCollage images={t.hero.collage.map((x) => x.src)} />
        <div className="relative z-10 max-w-5xl mx-auto px-5 sm:px-8 text-center" {...c}>
          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 mb-6" {...c}>
            {t.hero.title}
          </h1>
          {t.hero.text && (
            <p className="text-lg sm:text-xl font-bold text-slate-900 mb-3" {...c}>
              {t.hero.text}
            </p>
          )}
        </div>
      </section>
      {/* รูปและคลิปเป็นชุดลดหลั่นชุดเดียว ปุ่มหมวดอยู่ใต้แกลเลอรี (Demo V148) */}
      <PortfolioGallery works={works} t={t.list} base={href(lang, "portfolio")} />
    </SiteMain>
  );
}
