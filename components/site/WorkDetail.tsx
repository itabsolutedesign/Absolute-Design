import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import { lines } from "@/lib/cms/fields";
import type { PageContent } from "@/lib/cms/store";
import { href } from "@/lib/site/dictionary";
import type { PublicWork } from "@/lib/site/works";
import { workCategoryLabel } from "@/lib/site/work-categories";
import BackToWorks from "./BackToWorks";
import CaseMedia from "./CaseMedia";
import SiteMain from "./SiteMain";

// เนื้อหาหน้ารายละเอียดผลงาน — ใช้ทั้งหน้าจริง (/portfolio/<slug>) และหน้าดูร่างของหลังบ้าน (/portfolio/preview/<id>)
const c = { "data-astro-cid-53auzzrf": "" };
type PortfolioPage = PageContent<"portfolio">;

export default function WorkDetail({
  lang,
  page,
  work,
  banner,
}: {
  lang: Locale;
  page: PortfolioPage;
  work: PublicWork;
  banner?: React.ReactNode;
}) {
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
      {banner}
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
