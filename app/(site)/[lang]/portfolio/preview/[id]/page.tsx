import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LOCALES, isLocale } from "@/lib/i18n";
import { getAdminWith } from "@/lib/admin-auth";
import { getSitePage } from "@/lib/cms/store";
import { href } from "@/lib/site/dictionary";
import { getWorkForPreview } from "@/lib/site/works";
import WorkDetail from "@/components/site/WorkDetail";

// ดูร่างผลงานก่อนเผยแพร่ (เปิดจากหลังบ้าน > เว็บไซต์ > รายการผลงาน > ดูตัวอย่าง)
// · เฉพาะผู้ดูแลที่ล็อกอินและมีสิทธิ์ดูเมนูเว็บไซต์ — คนทั่วไปได้ 404 (ไม่บอกว่ามีผลงานนี้)
// · ไม่ให้ search engine เก็บ และไม่แคช (อ่านจากฐานข้อมูลทุกครั้ง)
type Props = PageProps<"/[lang]/portfolio/preview/[id]">;
const ID = /^[\w-]{1,64}$/;

export const metadata: Metadata = { robots: { index: false, follow: false } };

// ต้องมีอย่างน้อย 1 ค่า (cacheComponents) — "_" ไม่มีอยู่จริง ได้ 404 · id จริงเรนเดอร์ตอนเปิด (อ่าน session ทุกครั้ง)
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang, id: "_" }));
}

export default function WorkPreviewPage({ params }: Props) {
  return (
    <Suspense fallback={null}>
      <Preview params={params} />
    </Suspense>
  );
}

async function Preview({ params }: { params: Props["params"] }) {
  await connection();
  const { lang, id } = await params;
  if (!isLocale(lang) || !ID.test(id)) notFound();
  if (!(await getAdminWith("website", "view"))) notFound();
  const [page, found] = await Promise.all([getSitePage("portfolio", lang), getWorkForPreview(lang, id)]);
  if (!found) notFound();
  const other = lang === "th" ? "en" : "th";
  const th = lang === "th";

  const banner = (
    <div
      role="status"
      style={{ background: found.isPublished ? "#ecfdf5" : "#fffbeb", borderBottom: "1px solid #e2e8f0", fontFamily: "Prompt, sans-serif" }}
    >
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-700">
        <strong>{found.isPublished ? (th ? "ตัวอย่าง (เผยแพร่อยู่)" : "Preview (published)") : th ? "ร่าง — ยังไม่เผยแพร่" : "Draft — not published"}</strong>
        <span>{th ? "หน้านี้เห็นเฉพาะผู้ดูแลที่ล็อกอิน" : "Only signed-in admins can see this page."}</span>
        <Link className="underline text-[#008080]" href={`/${other}/portfolio/preview/${id}`}>
          {other === "en" ? "ดูฉบับภาษาอังกฤษ" : "View Thai version"}
        </Link>
        {found.isPublished && (
          <Link className="underline text-[#008080]" href={`${href(lang, "portfolio")}/${found.slug}`}>
            {th ? "เปิดหน้าจริง" : "Open live page"}
          </Link>
        )}
        <Link className="underline text-[#008080]" href="/ab-admin/website/works">
          {th ? "กลับไปหลังบ้าน" : "Back to admin"}
        </Link>
      </div>
    </div>
  );

  return <WorkDetail lang={lang} page={page} work={found.work} banner={banner} />;
}
