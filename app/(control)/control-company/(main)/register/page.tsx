import { Suspense } from "react";
import { controlPerms } from "@/lib/control/session";
import { connection } from "next/server";
import { listQuotations } from "@/lib/control/queries";
import { PageHead, Pager, SearchBox, fmt } from "@/components/control/ui";
import FilterSelect from "@/components/control/actions/FilterSelect";
import { ActionMenu } from "@/components/control/actions/ActionMenu";
import { reviseQuotation, deleteQuotation, createJobFromQuotation } from "../quotations/actions";

export const metadata = { title: "รายการใบเสนอราคา" };

/** ลิงก์ไฟล์จาก query string — แสดงเฉพาะลิงก์ https ของ SharePoint / OneDrive (กันลิงก์ปลอมจาก URL) */
function safeSharePointUrl(raw?: string) {
  if (!raw || raw === "off") return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && (u.hostname.endsWith(".sharepoint.com") || u.hostname === "onedrive.live.com") ? u.href : null;
  } catch {
    return null;
  }
}

async function RegisterPageContent({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; year?: string; month?: string; status?: string; sort?: string; saved?: string; pdf?: string }> }) {
  await connection(); // อ่านข้อมูลจริงทุกครั้ง (Next 16 cacheComponents)
  const can = await controlPerms();
  if (!can.view) return null; // ไม่มีสิทธิ์ → ไม่ดึงข้อมูล (layout แสดงข้อความแจ้ง)
  const sp = await searchParams;
  const now = new Date();
  // ค่าเริ่มต้น: ปีและเดือนปัจจุบัน (ค้นหาแล้วจะค้นทุกเดือน / ทุกปี)
  const year = sp.year ?? (sp.q ? "" : String(now.getFullYear() + 543));
  const month = sp.month ?? (sp.q ? "" : String(now.getMonth() + 1));
  const { rows, total, page, pages } = await listQuotations({ ...sp, year, month });
  const by = now.getFullYear() + 543;
  // มาจาก ใบเสนอราคา › พิมพ์ / บันทึก PDF: ?saved=<เลข QT>&pdf=<ลิงก์ไฟล์ใน SharePoint | off>
  const saved = sp.saved?.slice(0, 40);
  const pdfUrl = safeSharePointUrl(sp.pdf);
  return (
    <>
      <PageHead title="รายการใบเสนอราคา" year={false} />
      {saved && (
        <div role="status" className="panel" style={{ marginBottom: 16, padding: "14px 20px", background: "#e7f4ee", color: "#1b6e3c", fontWeight: 600 }}>
          บันทึกใบเสนอราคา {saved} แล้ว
          {pdfUrl ? (
            <>
              {" · บันทึก PDF แล้ว · "}
              <a href={pdfUrl} target="_blank" rel="noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>เปิดไฟล์ PDF</a>
            </>
          ) : sp.pdf === "off" ? (
            " · ไม่ได้บันทึก PDF (ปิดการบันทึกอัตโนมัติไว้ที่ ตั้งค่าการจัดเก็บข้อมูล)"
          ) : (
            " · บันทึก PDF แล้ว"
          )}
        </div>
      )}
      <div className="panel">
        {/* สำรอง (ส่งออก) ต้องมีสิทธิ์แก้ไขระบบควบคุมบริษัท */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- ดาวน์โหลดไฟล์จาก API ไม่ใช่หน้าเว็บ */}
        {can.edit && <div className="toolbar end"><a className="btn primary" style={{ height: 46 }} href="/api/control-company/export/quotations">สำรองใบเสนอราคาทั้งหมด</a></div>}
        <div className="toolbar" style={{ marginTop: 16 }}>
          <SearchBox q={sp.q} style={{ flex: 1.15 }} placeholder="ค้นหาเลข QT ลูกค้า หรือรายละเอียดงาน ทุกเดือน / ทุกปี" />
          <FilterSelect param="year" centered width={170} value={year} options={[{ value: "", label: "ทุกปี" }, ...[0, 1, 2].map((i) => ({ value: String(by - i), label: `${by - i} / ${by - i - 543}` }))]} />
          <FilterSelect param="month" centered width={170} value={month} options={[{ value: "", label: "ทุกเดือน" }, ...Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: i + 1 === now.getMonth() + 1 ? "เดือนปัจจุบัน" : `เดือน ${i + 1}` }))]} />
          <FilterSelect param="status" centered width={170} options={[{ value: "", label: "ทั้งหมด" }, { value: "nojob", label: "ยังไม่มีงาน / PO" }, { value: "job", label: "มีงาน / PO แล้ว" }]} />
          <FilterSelect param="sort" width={234} options={[{ value: "", label: "เลขใบเสนอราคา มาก → น้อย" }, { value: "asc", label: "เลขใบเสนอราคา น้อย → มาก" }, { value: "date", label: "วันที่ ใหม่ → เก่า" }]} />
        </div>
        <div style={{ height: 18, background: "#e8f2f1", borderRadius: 6, margin: "0 0 12px" }} />
        <div className="table-wrap" style={{ overflow: "visible" }}>
          <table className="tbl teal">
            <thead>
              <tr><th style={{ width: 300 }}>เลขใบเสนอราคา</th><th>วันที่</th><th>ลูกค้า</th><th>ก่อน VAT</th><th>รวม VAT</th><th>หัก ณ ที่จ่าย 3%</th><th>ยอดรับสุทธิ</th><th>คำสั่ง</th></tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={8} className="empty">ไม่พบใบเสนอราคา</td></tr>}
              {rows.map((q) => (
                <tr key={q.id}>
                  <td>
                    <a className="link" href={`/control-company/quotations?id=${q.id}`}>{q.number}</a>
                    <span className="sub" style={{ maxWidth: 270, margin: "8px auto 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{q.firstLine}</span>
                  </td>
                  <td>{q.date}</td><td>{q.customer}</td>
                  <td className="num">{fmt(q.beforeVat)}</td><td className="num">{fmt(q.total)}</td><td className="num">{fmt(q.wht)}</td><td className="num">{fmt(q.net)}</td>
                  <td>
                    <ActionMenu items={[
                      { label: can.edit ? "เปิด / แก้ไข" : "เปิดดู", href: `/control-company/quotations?id=${q.id}` },
                      { label: "พิมพ์ / PDF", href: `/control-company/print/quotations/${q.id}`, newTab: true },
                      ...(can.create ? [{ label: "ทำ Revise ใหม่", run: reviseQuotation.bind(null, q.id), confirm: `สร้าง Revise ใหม่จาก ${q.number}?` }] : []),
                      ...(q.hasJob || !(can.create && can.edit) ? [] : [{ label: "สร้างงาน / PO", run: createJobFromQuotation.bind(null, q.id), confirm: `สร้างงานจาก ${q.number}?` }]),
                      ...(can.delete ? [{ label: "ลบ", run: deleteQuotation.bind(null, q.id), confirm: `ลบใบเสนอราคา ${q.number}? ลบแล้วกู้คืนไม่ได้${q.jobCount + q.srCount ? ` · ใบนี้ผูกกับ${[q.jobCount && `งาน / PO ${q.jobCount} รายการ`, q.srCount && `Service Report ${q.srCount} รายการ`].filter(Boolean).join(" และ ")} ซึ่งจะยังอยู่ แต่ไม่อ้างถึงใบเสนอราคานี้แล้ว` : ""}`, danger: true }] : []),
                    ]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager total={total} page={page} pages={pages} query={{ ...sp, year, month }} label={<>รายการ<br />ต่อหน้า</>} />
      </div>
    </>
  );
}

// เนื้อหาหน้าอยู่ใน <Suspense> ของหน้าเอง (Next 16: อ่าน session/ข้อมูลภายใน Suspense → เปลี่ยนหน้าได้ทันที)
export default function RegisterPage(props: Parameters<typeof RegisterPageContent>[0]) {
  return (
    <Suspense fallback={<p className="muted" style={{ padding: 24 }}>กำลังโหลด...</p>}>
      <RegisterPageContent {...props} />
    </Suspense>
  );
}
