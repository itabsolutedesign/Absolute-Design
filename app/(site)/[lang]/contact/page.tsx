import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { lines } from "@/lib/cms/fields";
import { getSitePage } from "@/lib/cms/store";
import { contactInfo, getUi } from "@/lib/site/dictionary";
import { getSiteCompany } from "@/lib/site/cached";
import { Lucide } from "@/components/site/icons";
import ContactChannels from "@/components/site/ContactChannels";
import ContactForm from "@/components/site/ContactForm";
import SiteMain from "@/components/site/SiteMain";
import { CONTACT_LOGO_HTML } from "@/components/site/contact-logo-html";

// ติดต่อเรา: ข้อความแก้ได้ที่หลังบ้าน > เว็บไซต์ > ติดต่อเรา
// ชื่อบริษัท ที่อยู่ เบอร์ อีเมล LINE เลขผู้เสียภาษี มาจากหลังบ้าน > ตั้งค่าบริษัท
const c = { "data-astro-cid-3dsyqeef": "" };
const MAP_EMBED = /^https:\/\/www\.google\.com\/maps\/embed\?[^\s"'<>]+$/;
const MAP_LINK = /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|www\.google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)\/[^\s"'<>]*$/;
// แจ้งการเก็บข้อมูลส่วนบุคคลใต้ฟอร์ม (PDPA ม.23) ลิงก์ไปหน้านโยบายความเป็นส่วนตัว
const PRIVACY = {
  th: {
    text: "ข้อมูลที่คุณส่ง (ชื่อ เบอร์โทร ข้อความ ไฟล์แนบ และ IP) ใช้เพื่อติดต่อกลับและเสนอบริการตามที่คุณสอบถามเท่านั้น อ่านรายละเอียดได้ที่",
    link: "นโยบายความเป็นส่วนตัว",
    href: "/th/privacy-policy",
  },
  en: {
    text: "The information you send (name, phone, message, attachments and IP address) is used only to reply to your enquiry. See our",
    link: "Privacy Policy",
    href: "/en/privacy-policy",
  },
} as const;
const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

export async function generateMetadata({ params }: PageProps<"/[lang]/contact">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const { seo } = await getSitePage("contact", lang);
  return { title: seo.title, description: seo.description, alternates: { languages: { th: "/th/contact", en: "/en/contact" } } };
}

export default async function ContactPage({ params }: PageProps<"/[lang]/contact">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const [t, layout, { company }] = await Promise.all([getSitePage("contact", lang), getSitePage("layout", lang), getSiteCompany(lang)]);
  const info = contactInfo(lang, company);
  const ui = getUi(lang);
  const mapEmbed = MAP_EMBED.test(t.location.mapEmbed.trim()) ? t.location.mapEmbed.trim() : "";
  const mapUrl = MAP_LINK.test(t.info.mapUrl.trim()) ? t.info.mapUrl.trim() : "";
  const logoLabel = lang === "th" ? `โลโก้${info.name} พร้อมเฟืองหมุน` : `${info.name} logo with rotating gear`;

  return (
    <SiteMain>
      <section className="site-cover contact-cover" {...c}>
        {/* ภาพปกแบบ collage ตาม Demo V148 (ตำแหน่ง/ขนาดต่อจอกำหนดใน site.css: .contact-cover-*) */}
        <div className="contact-cover-collage" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- ภาพตกแต่งปก */}
          <img className="contact-cover-cnc" src="/site/img/contact-cnc-controls.webp" alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element -- ภาพตกแต่งปก */}
          <img className="contact-cover-simulator" src="/site/img/contact-simulator-cutout.webp" alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element -- ภาพตกแต่งปก */}
          <img className="contact-cover-fanuc" src="/site/img/contact-fanuc.webp" alt="" />
        </div>
        <div className="contact-cover-inner" {...c}>
          <div className="contact-cover-copy" {...c}>
            <h1 {...c}>{t.hero.title}</h1>
            {t.hero.text && <p {...c}>{t.hero.text}</p>}
          </div>
          {/* โลโก้คงที่จากต้นแบบ (ไม่มีข้อมูลจากผู้ใช้ ยกเว้นชื่อบริษัทที่ escape แล้ว) */}
          <div className="contact-cover-logo" {...c} dangerouslySetInnerHTML={{ __html: CONTACT_LOGO_HTML.replace("__LABEL__", () => esc(logoLabel)) }} />
        </div>
      </section>

      <section className="py-12 sm:py-16 bg-white" {...c}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8" {...c}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8" {...c}>
            <div className="contact-card lg:col-span-6 space-y-8 font-['Prompt']" {...c}>
              <div className="p-5 sm:p-7 rounded-2xl border border-slate-200 bg-white space-y-6 shadow-sm" {...c}>
                <h2 className="company-contact-name text-xl font-bold text-slate-900" {...c}>
                  {info.name}
                </h2>
                <div className="space-y-4 text-slate-600 text-sm" {...c}>
                  {t.info.contactPerson && (
                    <div className="flex items-center gap-3" {...c}>
                      <Lucide name="user" cid="3dsyqeef" hidden={false} className="w-5 h-5 text-[#008080] flex-shrink-0" />
                      <span {...c}>
                        <span className="font-semibold text-slate-700" {...c}>
                          {t.info.contactPersonLabel}
                        </span>{" "}
                        {t.info.contactPerson}
                      </span>
                    </div>
                  )}
                  {info.taxId && (
                    <div className="flex items-center gap-3" {...c}>
                      <Lucide name="file-text" cid="3dsyqeef" hidden={false} className="w-5 h-5 text-[#008080] flex-shrink-0" />
                      <span {...c}>
                        <span className="font-semibold text-slate-700" {...c}>
                          {t.info.taxIdLabel}
                        </span>{" "}
                        {info.taxId}
                      </span>
                    </div>
                  )}
                  <div className="flex items-start gap-3" {...c}>
                    <Lucide name="map-pin" cid="3dsyqeef" hidden={false} className="w-5 h-5 text-[#008080] mt-0.5 flex-shrink-0" />
                    <div {...c}>
                      <p {...c}>{info.address}</p>
                      {mapUrl && (
                        <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-[#008080] underline underline-offset-4 mt-2" {...c}>
                          {t.info.mapLink}
                        </a>
                      )}
                    </div>
                  </div>
                  {(t.info.hours || t.info.appointment) && (
                    <div className="flex items-center gap-3" {...c}>
                      <Lucide name="clock" cid="3dsyqeef" hidden={false} className="w-5 h-5 text-[#008080] flex-shrink-0" />
                      <div {...c}>
                        {t.info.hours && <p {...c}>{t.info.hours}</p>}
                        {t.info.appointment && (
                          <p className="mt-2 text-xs leading-relaxed" {...c}>
                            {t.info.appointment}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <ContactChannels variant="light" t={layout.channels} phone={info.phone} email={info.email} lineUrl={info.lineUrl} closeText={ui.qrClose} />
              </div>
            </div>
            <div className="contact-card lg:col-span-6 font-['Prompt']" {...c}>
              <ContactForm t={{ ...t.form, topics: lines(t.form.topics) }} locale={lang} privacy={PRIVACY[lang]} />
            </div>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-12 sm:py-16" {...c}>
        <div className="max-w-6xl mx-auto px-5 sm:px-8" {...c}>
          <div className="mb-7 text-center" {...c}>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900" {...c}>
              {t.location.title}
            </h2>
            <p className="text-slate-600 mt-3" {...c}>
              {info.address}
            </p>
          </div>
          {mapEmbed && (
            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white" {...c}>
              <iframe
                title={t.location.mapTitle}
                src={mapEmbed}
                className="w-full h-80 sm:h-[420px]"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                {...c}
              />
            </div>
          )}
          {mapUrl && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-6" {...c}>
              <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-[#008080] text-white px-6 py-3 font-bold" {...c}>
                {t.location.button}
              </a>
            </div>
          )}
        </div>
      </section>
    </SiteMain>
  );
}
