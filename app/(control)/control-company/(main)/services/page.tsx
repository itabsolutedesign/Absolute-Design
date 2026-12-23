import { Suspense } from "react";
import { controlPerms } from "@/lib/control/session";
import { connection } from "next/server";
import { listServiceReports, customerSelectOptions, quotationSelectOptions, serviceLinkOptions } from "@/lib/control/queries";
import { PageHead, SearchBox } from "@/components/control/ui";
import FormModal from "@/components/control/actions/FormModal";
import FilterSelect from "@/components/control/actions/FilterSelect";
import { ActionButton } from "@/components/control/actions/ActionMenu";
import { serviceFields, WARRANTY_OPTIONS, SR_DEFAULT_TERMS } from "@/lib/control/forms";
import { saveServiceReport, deleteServiceReport, importServiceReports } from "@/lib/control/actions/services";

export const metadata = { title: "Service Report" };

async function ServicesPageContent({ searchParams }: { searchParams: Promise<{ q?: string; customer?: string; warranty?: string; year?: string }> }) {
  await connection(); // อ่านข้อมูลจริงทุกครั้ง (Next 16 cacheComponents)
  const can = await controlPerms();
  if (!can.view) return null; // ไม่มีสิทธิ์ → ไม่ดึงข้อมูล (layout แสดงข้อความแจ้ง)
  const sp = await searchParams;
  const [groups, customers, quotations, links] = await Promise.all([listServiceReports(sp), customerSelectOptions(), quotationSelectOptions(), serviceLinkOptions()]);
  const fields = serviceFields(customers, quotations, links.jobs, links.reports);
  const thisYear = new Date().getFullYear();
  return (
    <>
      <PageHead title="Service Report" />
      <div className="panel">
        <div className="toolbar" style={{ justifyContent: "space-between" }}>
          {can.create ? (
            <FormModal trigger="เพิ่ม Service Report" triggerClass="btn primary" triggerStyle={{ height: 46 }} title="เพิ่ม Service Report"
              fields={fields} action={saveServiceReport} initial={{ date: new Date().toISOString().slice(0, 10), warranty: "UNKNOWN", mode: "scan", warrantyTerms: SR_DEFAULT_TERMS }} />
          ) : <span />}
          {/* สำรอง (ส่งออก) ต้องมีสิทธิ์แก้ไข · นำเข้า = เพิ่ม + แก้ไข */}
          {can.edit && (
            <div style={{ display: "flex", gap: 10 }}>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- ดาวน์โหลดไฟล์จาก API ไม่ใช่หน้าเว็บ */}
              <a className="btn" href="/api/control-company/export/services">สำรองรายงานและไฟล์แนบ</a>
              {can.create && (
                <FormModal trigger="นำเข้าสำรอง" title="นำเข้าไฟล์สำรอง Service Report" submitLabel="นำเข้า" width={520}
                  fields={[{ name: "file", label: "ไฟล์สำรอง (.json)", type: "file", accept: "application/json,.json", span: 3, hint: "ใช้ไฟล์จากปุ่ม “สำรองรายงานและไฟล์แนบ” · เลขซ้ำจะอัปเดตทับ · ข้อมูลผิดแถวเดียวจะไม่นำเข้าเลย" }]}
                  action={importServiceReports} />
              )}
            </div>
          )}
        </div>
        <div className="toolbar" style={{ marginTop: 18 }}>
          <SearchBox q={sp.q} style={{ flex: 1.6 }} placeholder="ค้นหารายงาน เครื่อง Serial No. หรือปัญหา" />
          <FilterSelect param="customer" centered width={360} options={[{ value: "", label: "ลูกค้าทั้งหมด" }, ...customers]} />
          <FilterSelect param="warranty" centered width={172} options={[{ value: "", label: "ประกันทั้งหมด" }, ...WARRANTY_OPTIONS, { value: "SOON", label: "สิ้นสุดภายใน 30 วัน" }]} />
          <FilterSelect param="year" width={96} options={[{ value: "", label: "ทุกปี" }, ...[0, 1, 2].map((i) => ({ value: String(thisYear - i), label: String(thisYear - i) }))]} />
        </div>
        {groups.length === 0 && <div className="card empty">ไม่พบ Service Report</div>}
        {groups.map((g) => (
          <details key={g.year} open className="card" style={{ padding: 24, marginTop: 6, marginBottom: 16 }}>
            <summary className="svc-group" style={{ cursor: "pointer" }}><span aria-hidden>📁</span> {g.year} · {g.items.length}</summary>
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr><th>Report</th><th>ลูกค้า</th><th>วันที่</th><th>งาน / เครื่องจักร / อะไหล่</th><th>ปัญหา</th><th>ประกัน</th><th>คำสั่ง</th></tr>
                </thead>
                <tbody>
                  {g.items.map((s) => (
                    <tr key={s.id}>
                      <td>{s.number}{s.qt && <span className="sub">{s.qt}</span>}</td>
                      <td style={{ maxWidth: 200, lineHeight: 1.6 }}>{s.customer}</td>
                      <td>{s.date}</td>
                      <td style={{ maxWidth: 190, lineHeight: 1.6 }}>
                        {s.job}
                        {s.machine && <span className="sub">Machine: {s.machine}</span>}
                        <span className="sub">Part No.: {s.part || "—"}</span>
                        <span className="sub">Serial No. (Part): {s.serial || "—"}</span>
                      </td>
                      <td style={{ maxWidth: 160, lineHeight: 1.6 }}>{s.problem}{s.status && <span className="sub">{s.status}</span>}<span className="sub">{s.mode === "digital" ? "รายงานในระบบ" : "ใบสแกน"}</span></td>
                      <td>{s.warranty}{s.wdate && <span className="sub">{s.wdate}</span>}</td>
                      <td>
                        <div className="actions">
                          {can.edit && (
                            <FormModal trigger="เปิด / แก้ไข" triggerClass="btn sm" triggerStyle={{ height: 38 }} title={`Service Report ${s.number}`}
                              fields={fields} action={saveServiceReport} hidden={{ id: s.id }} initial={s.raw} />
                          )}
                          <div style={{ display: "flex", gap: 8 }}>
                            <a className="btn sm" style={{ height: 38 }} href={`/control-company/print/services/${s.id}`} target="_blank">PDF</a>
                            {can.delete && (
                              <ActionButton label="ลบ" className="btn sm danger" style={{ height: 38 }} danger run={deleteServiceReport.bind(null, s.id)}
                                confirm={`ลบ Service Report ${s.number}? ลบแล้วกู้คืนไม่ได้ (ไฟล์ใน SharePoint ไม่ถูกลบ)`} />
                            )}
                          </div>
                          <details style={{ fontSize: 13 }}>
                            <summary style={{ cursor: "pointer" }}>ไฟล์แนบ ({s.files.length})</summary>
                            {s.files.length === 0 ? <div className="muted small">ยังไม่มีไฟล์</div> : s.files.map((f) => (
                              <div key={f.id}><a className="link small" href={`/api/control-company/files/${f.driveItemId}/download`}>{f.name}</a></div>
                            ))}
                          </details>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ))}
      </div>
    </>
  );
}

// เนื้อหาหน้าอยู่ใน <Suspense> ของหน้าเอง (Next 16: อ่าน session/ข้อมูลภายใน Suspense → เปลี่ยนหน้าได้ทันที)
export default function ServicesPage(props: Parameters<typeof ServicesPageContent>[0]) {
  return (
    <Suspense fallback={<p className="muted" style={{ padding: 24 }}>กำลังโหลด...</p>}>
      <ServicesPageContent {...props} />
    </Suspense>
  );
}
