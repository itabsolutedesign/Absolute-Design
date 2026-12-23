import { Suspense } from "react";
import { canViewControl } from "@/lib/control/session";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getServiceReport, thDate, WARRANTY_LABEL } from "@/lib/control/queries";
import Letterhead from "../../Letterhead";
import { SR_SERVICE_TYPES } from "@/lib/control/forms";


async function PrintServiceContent({ params }: { params: Promise<{ id: string }> }) {
  await connection(); // อ่านข้อมูลจริงทุกครั้ง (Next 16 cacheComponents)
  if (!(await canViewControl())) return null; // ไม่มีสิทธิ์ → ไม่ดึงข้อมูล (layout แสดงข้อความแจ้ง)
  const { id } = await params;
  const r = await getServiceReport(id);
  if (!r) notFound();
  return (
    <>
      <title>{r.number}</title>
      <Letterhead title="Service Report" number={r.number} date={thDate(r.date)} />
      <table className="ptable">
        <tbody>
          <tr><th>Company / ลูกค้า</th><td colSpan={3}>{r.customer.name}<div className="small muted">{r.customer.address}</div></td></tr>
          <tr><th>Job Name</th><td colSpan={3}>{r.jobTitle}</td></tr>
          <tr><th>Machine Name</th><td>{r.machineName ?? "—"}</td><th>Location</th><td>{r.location ?? "—"}</td></tr>
          <tr><th>Machine Serial</th><td>{r.machineSerial ?? "—"}</td><th>Machine Type</th><td>{r.machineType ?? "—"}</td></tr>
          <tr><th>Part No.</th><td>{r.partNo ?? "—"}</td><th>Serial No.</th><td>{r.serialNo ?? "—"}</td></tr>
          <tr><th>Check By</th><td style={{ color: "#1d4ed8" }}>{r.engineer ?? "—"}</td><th>ใบเสนอราคา / งาน</th><td>{[r.quotation?.number, r.job?.poNumber ?? r.job?.title].filter(Boolean).join(" · ") || "—"}</td></tr>
          <tr><th>Service Type</th><td colSpan={3}>
            {SR_SERVICE_TYPES.map((t) => <span key={t.value} style={{ marginRight: 16 }}>{r.serviceType === t.value ? "☑" : "☐"} {t.label}</span>)}
            {r.caseType && <span className="small muted"> · {r.caseType}</span>}
          </td></tr>
          <tr><th>Nature of problem</th><td colSpan={3} style={{ whiteSpace: "pre-wrap" }}>{r.problem ?? "—"}</td></tr>
          {r.mode === "digital" && <>
            <tr><th>Service / ผลการตรวจ</th><td colSpan={3} style={{ whiteSpace: "pre-wrap", minHeight: 120 }}>{r.work ?? "—"}</td></tr>
            <tr><th>Recommended</th><td colSpan={3} style={{ whiteSpace: "pre-wrap" }}>{r.recommendation ?? "—"}</td></tr>
          </>}
          <tr><th>Status</th><td>{r.machineStatus ?? "—"}</td><th>Work Duration</th><td>{r.duration ?? "—"}</td></tr>
          {r.printWarranty ? (
            <tr><th>การรับประกัน</th><td colSpan={3}>
              {WARRANTY_LABEL[r.warranty]}{r.warrantyStart && ` · เริ่ม ${thDate(r.warrantyStart)}`}{r.warrantyUntil && ` ถึง ${thDate(r.warrantyUntil)}`}{r.warrantyMonths ? ` (${r.warrantyMonths} เดือน)` : ""}
              {r.warrantyTerms && <div className="small muted" style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{r.warrantyTerms}</div>}
            </td></tr>
          ) : (
            <tr><th>ประกัน</th><td colSpan={3}>{WARRANTY_LABEL[r.warranty]}{r.warrantyUntil && ` ถึง ${thDate(r.warrantyUntil)}`}</td></tr>
          )}
          <tr><th>ไฟล์แนบ</th><td colSpan={3}>{r.files.length ? r.files.map((f) => f.name).join(", ") : "—"}</td></tr>
        </tbody>
      </table>
      <div className="signs"><div>Engineer{r.engineer ? ` (${r.engineer})` : ""}</div><div>Customer / ลูกค้า</div></div>
    </>
  );
}

// เนื้อหาหน้าอยู่ใน <Suspense> ของหน้าเอง (Next 16: อ่าน session/ข้อมูลภายใน Suspense → เปลี่ยนหน้าได้ทันที)
export default function PrintService(props: Parameters<typeof PrintServiceContent>[0]) {
  return (
    <Suspense fallback={<p className="muted" style={{ padding: 24 }}>กำลังโหลด...</p>}>
      <PrintServiceContent {...props} />
    </Suspense>
  );
}
