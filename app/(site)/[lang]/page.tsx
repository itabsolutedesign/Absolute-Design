import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { lines } from "@/lib/cms/fields";
import { getSitePage } from "@/lib/cms/store";
import { href } from "@/lib/site/dictionary";
import { ServiceIcon, type IconName } from "@/components/site/icons";
import SiteMain from "@/components/site/SiteMain";
import PortfolioGallery from "@/components/site/PortfolioGallery";
import { listHomeWorks } from "@/lib/site/works";

// หน้าแรก: ส่วนเปิด (hero) + แกลเลอรีผลงาน (เลือกในหลังบ้าน > รายการผลงาน > แสดงในหน้าแรก) + บริการหลัก + ชวนติดต่อ
// ข้อความ/รูปแก้ได้ที่หลังบ้าน > เว็บไซต์ > หน้าแรก
// คลาสและ data-astro-cid ตรงกับต้นแบบ เพื่อใช้ CSS ชุดเดียวกัน (app/(site)/site.css)
const hero = { "data-astro-cid-6o27kgmg": "" };
const svc = { "data-astro-cid-67wp7oc7": "" };

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const { seo } = await getSitePage("home", lang);
  return { title: seo.title, description: seo.description, alternates: { languages: { th: "/th", en: "/en" } } };
}

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const [t, works, portfolio] = await Promise.all([getSitePage("home", lang), listHomeWorks(lang), getSitePage("portfolio", lang)]);

  return (
    <SiteMain outline={false}>
      <section
        className="site-cover hero-stage relative flex items-center justify-center overflow-hidden py-12 lg:py-20 bg-slate-50"
        {...hero}
      >
        {t.hero.image && (
          // eslint-disable-next-line @next/next/no-img-element -- ภาพพื้นหลังจาง ๆ เต็มพื้นที่
          <img src={t.hero.image} alt="" className="absolute inset-0 w-full h-full object-cover opacity-[0.16]" fetchPriority="high" {...hero} />
        )}
        <div className="hero-content max-w-6xl mx-auto px-5 sm:px-10 py-4 sm:py-6 relative z-10" {...hero}>
          <div className="hero-copy text-center space-y-5" {...hero}>
            <h1 className="hero-fade hero-headline profile-headline" {...hero}>
              <span className="headline-line" {...hero}>
                {t.hero.before}
                {t.hero.accent && (
                  <span className="cnc-accent" {...hero}>
                    {t.hero.accent}
                  </span>
                )}
                {t.hero.after}
              </span>
            </h1>
            <p className="hero-fade hero-subtitle text-base sm:text-lg text-slate-700 max-w-3xl mx-auto leading-relaxed font-medium" {...hero}>
              {lines(t.hero.support).map((line) => (
                <span key={line} className="support-line" {...hero}>
                  {line}
                </span>
              ))}
              {t.hero.benefit && (
                <strong className="support-line hero-benefit" {...hero}>
                  {t.hero.benefit}
                </strong>
              )}
            </p>
          </div>
        </div>
      </section>

      {/* แกลเลอรีรูป+คลิปงานจริงแบบลดหลั่น (Demo V148) — ใช้ผลงานชุดเดียวกับหน้าผลงาน ไม่มีปุ่มหมวด */}
      {works.length > 0 && <PortfolioGallery works={works} t={portfolio.list} base={href(lang, "portfolio")} filters={false} />}

      <section className="readable-services" aria-label={t.services.label} {...svc}>
        <div className="services-container" {...svc}>
          <div className="readable-grid" {...svc}>
            {t.services.cards.map((card, i) => (
              <article key={i} className="readable-card" {...svc}>
                <div className="card-heading" {...svc}>
                  <div className="symbol" {...svc}>
                    <ServiceIcon name={card.icon as IconName} />
                  </div>
                  <h3 {...svc}>{card.title}</h3>
                </div>
                <p {...svc}>{card.text}</p>
                <Link href={href(lang, "services")} {...svc}>
                  {t.services.linkText}{" "}
                  <span aria-hidden="true" {...svc}>
                    ↗
                  </span>
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* กรอบ CTA เขียวเข้มมุมมน (ads-contact-cta) ปุ่มเดียวไปหน้าติดต่อ */}
      <section className="py-16 bg-white ads-contact-cta" {...hero}>
        <div className="max-w-4xl mx-auto px-6 text-center" {...hero}>
          <h2 className="text-3xl font-bold mb-5" {...hero}>
            {t.cta.title}
          </h2>
          <p className="text-slate-600 leading-relaxed mb-7" {...hero}>
            {t.cta.text}
          </p>
          <Link href={href(lang, "contact")} className="inline-block bg-[#008080] text-white rounded-xl px-7 py-4 font-bold" {...hero}>
            {t.cta.button}
          </Link>
        </div>
      </section>
    </SiteMain>
  );
}
