import { Suspense } from "react";
import { controlPerms } from "@/lib/control/session";
import { connection } from "next/server";
import { listJobs, unlinkedDocumentSummary, customerSelectOptions, quotationSelectOptions, serviceReportOptionsByCustomer } from "@/lib/control/queries";
import { PageHead, SearchBox, fmt } from "@/components/control/ui";
import FormModal from "@/components/control/actions/FormModal";
import FilterSelect from "@/components/control/actions/FilterSelect";
import { ActionButton, StatusSelect, ViewModal } from "@/components/control/actions/ActionMenu";
import { jobFields, deliveryFields, JOB_STATUS_OPTIONS } from "@/lib/control/forms";
import { saveJob, saveDelivery, updateJobStatus, deleteJob, closeJob, purgeTrialJobs, autoLinkDocuments } from "@/lib/control/actions/jobs";

export const metadata = { title: "งานและ PO" };

const KIND_LABEL: Record<string, string> = {
  BILLING: "ใบวางบิล", TAX_INVOICE: "ใบกำกับภาษี", RECEIPT: "ใบเสร็จรับเงิน", CASH_SALE: "ขายเงินสด", CREDIT_NOTE: "ใบลดหนี้",
  DEBIT_NOTE: "ใบเพิ่มหนี้", PURCHASE_ORDER: "ใบสั่งซื้อ", RECEIVING: "ใบรับสินค้า", EXPENSE: "ค่าใช้จ่าย", WHT: "หัก ณ ที่จ่าย", PAYMENT_VOUCHER: "ใบสำคัญจ่าย",
};

async function JobsPageContent({ searchParams }: { searchParams: Promise<{ q?: string; view?: string }> }) {
  await connection(); // อ่านข้อมูลจริงทุกครั้ง (Next 16 cacheComponents)
  const can = await controlPerms();
  if (!can.view) return null; // ไม่มีสิทธิ์ → ไม่ดึงข้อมูล (layout แสดงข้อความแจ้ง)
  const { q, view } = await searchParams;
  const [jobs, allJobs, unlinked, customers, quotations, reportsBy] = await Promise.all([
    listJobs({ q, view }), listJobs({ view: "all" }), unlinkedDocumentSummary(), customerSelectOptions(), quotationSelectOptions(), serviceReportOptionsByCustomer(),
  ]);
  const fields = jobFields(customers, quotations);
  const readyToClose = allJobs.filter((j) => j.status !== "CLOSED");

  return (
    <>
      <PageHead title="งานและ PO" />
      {(can.create || can.edit) && <div className="btn-row">
        {can.create && <FormModal trigger="เพิ่มข้อมูล" triggerClass="btn primary" title="เพิ่มงาน / PO" fields={fields} action={saveJob} initial={{ status: "WAITING_PO" }} />}
        {can.edit && <ViewModal trigger="แก้ไขข้อมูล" title="เลือกงานที่จะแก้ไข" className="btn" width={720}>
          <table className="mini">
            <thead><tr><th>งาน</th><th>PO</th><th /></tr></thead>
            <tbody>
              {allJobs.map((j) => (
                <tr key={j.id}>
                  <td>{j.title}<div className="small muted">{j.customer}</div></td><td>{j.po}</td>
                  <td className="r"><FormModal trigger="แก้ไข" triggerClass="btn xs" title="แก้ไขงาน" fields={fields} action={saveJob} hidden={{ id: j.id }} initial={j.raw} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </ViewModal>}
      </div>}
      <div className="panel">
        <div className="toolbar end">
          <ViewModal trigger="ผลตรวจการผูกเอกสารเก่า" title="ผลตรวจการผูกเอกสารเก่า" className="btn">
            <p className="muted" style={{ marginTop: 0 }}>เอกสารที่ยังไม่ได้ผูกกับงานใด</p>
            <table className="mini">
              <thead><tr><th>ชนิดเอกสาร</th><th className="r">จำนวน</th><th className="r">ยอดรวม</th></tr></thead>
              <tbody>
                {unlinked.length === 0 && <tr><td colSpan={3}>เอกสารทุกใบผูกกับงานแล้ว</td></tr>}
                {unlinked.map((u) => <tr key={u.kind}><td>{KIND_LABEL[u.kind]}</td><td className="r">{u.count}</td><td className="r">{fmt(u.total)}</td></tr>)}
              </tbody>
            </table>
            {can.edit && (
              <div style={{ marginTop: 16 }}>
                <ActionButton label="ผูกอัตโนมัติ (ลูกค้า + ยอดเงินตรงกับงาน)" className="btn" run={autoLinkDocuments} />
              </div>
            )}
          </ViewModal>
          <ViewModal trigger="เอกสารและยอดเงินตามงาน" title="เอกสารและยอดเงินตามงาน" className="btn" width={900}>
            <table className="mini">
              <thead><tr><th>งาน</th><th className="r">มูลค่างาน</th><th className="r">ออกใบกำกับ</th><th className="r">รับชำระ</th><th className="r">ต้นทุน</th><th className="r">กำไรขั้นต้น</th><th className="r">คงค้างรับ</th></tr></thead>
              <tbody>
                {allJobs.map((j) => (
                  <tr key={j.id}>
                    <td>{j.title}<div className="small muted">{j.po}</div></td>
                    <td className="r">{fmt(j.amount)}</td><td className="r">{fmt(j.invoiced)}</td><td className="r">{fmt(j.received)}</td>
                    <td className="r">{fmt(j.cost)}</td>
                    <td className="r" style={{ color: j.margin < 0 ? "var(--danger, #c0392b)" : undefined }}>{fmt(j.margin)}<div className="small muted">{j.marginPct.toFixed(1)}%</div></td>
                    <td className="r">{fmt(Math.max(0, j.invoiced - j.received))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ViewModal>
          <ViewModal trigger="ตรวจขั้นตอนและปิดงาน" title="ตรวจขั้นตอนและปิดงาน" className="btn" width={900}>
            <table className="mini">
              <thead><tr><th>งาน</th>{["ใบเสนอราคา", "PO", "ส่งมอบ", "ใบกำกับ", "รับชำระ"].map((h) => <th key={h} style={{ textAlign: "center" }}>{h}</th>)}<th /></tr></thead>
              <tbody>
                {readyToClose.length === 0 && <tr><td colSpan={7}>ไม่มีงานที่ยังไม่ปิด</td></tr>}
                {readyToClose.map((j) => (
                  <tr key={j.id}>
                    <td>{j.title}</td>
                    {j.checks.map((c) => <td key={c.label} style={{ textAlign: "center", color: c.ok ? "var(--primary)" : "var(--muted-2)" }}>{c.ok ? "✓" : "—"}</td>)}
                    <td className="r">
                      {can.edit && (
                        <ActionButton label="ปิดงาน" className="btn xs" run={closeJob.bind(null, j.id)}
                          confirm={j.checks.every((c) => c.ok) ? `ปิดงาน "${j.title}"?` : `งานนี้ยังทำไม่ครบทุกขั้นตอน (${j.checks.filter((c) => !c.ok).map((c) => c.label).join(", ")}) ต้องการปิดงานต่อหรือไม่?`} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ViewModal>
          {can.delete && (
            <ActionButton label="ล้างงาน / PO ที่ทดลอง" className="btn" danger run={purgeTrialJobs}
              confirm="ลบงานที่ยังรอ PO, ไม่มีเลข PO และไม่มีเอกสารผูกอยู่ทั้งหมด? ลบแล้วกู้คืนไม่ได้" />
          )}
        </div>
        <div className="toolbar">
          <FilterSelect param="view" width={165} options={[{ value: "", label: "งานที่ดำเนินอยู่" }, { value: "all", label: "งานทั้งหมด" }, { value: "closed", label: "ปิดงานแล้ว" }]} />
          <SearchBox q={q} placeholder="ค้นหางาน ลูกค้า หรือ PO" />
        </div>
        <div className="table-wrap" style={{ overflow: "visible" }}>
          <table className="tbl left">
            <thead><tr><th>งาน / ลูกค้า</th><th>ใบเสนอราคา / PO</th><th>จัดส่ง</th><th>สถานะ</th><th /></tr></thead>
            <tbody>
              {jobs.length === 0 && <tr><td colSpan={5} className="empty">ไม่มีงาน</td></tr>}
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td><span className="link">{j.title}</span><span className="sub">{j.customer}</span></td>
                  <td>{j.po}<span className="sub">{j.qt}</span></td>
                  <td>{j.ship}<span className="sub">{j.deliver}</span></td>
                  <td style={{ width: 270 }}>
                    {can.edit
                      ? <StatusSelect value={j.status} options={JOB_STATUS_OPTIONS} onChange={updateJobStatus.bind(null, j.id)} />
                      : JOB_STATUS_OPTIONS.find((o) => o.value === j.status)?.label ?? j.status}
                  </td>
                  <td style={{ width: 110 }}>
                    <ViewModal trigger="รายละเอียด" title={j.title} style={{ height: 38 }} width={820}>
                      <dl className="kv">
                        <dt>ลูกค้า</dt><dd>{j.customer}</dd>
                        <dt>ใบเสนอราคา</dt><dd>{j.qt}</dd>
                        <dt>PO</dt><dd>{j.po}</dd>
                        <dt>จัดส่ง / ส่งมอบ</dt><dd>{j.ship} · {j.deliver}</dd>
                        <dt>มูลค่างาน</dt><dd>{fmt(j.amount)}</dd>
                        <dt>ออกใบกำกับ / รับชำระ</dt><dd>{fmt(j.invoiced)} / {fmt(j.received)}</dd>
                        <dt>ต้นทุน / กำไรขั้นต้น</dt><dd>{fmt(j.cost)} / {fmt(j.margin)} ({j.marginPct.toFixed(1)}%)</dd>
                        <dt>เลขใบส่งของ</dt><dd>{j.delivery.number ?? "—"}</dd>
                        <dt>ลูกค้ารับ</dt><dd>{j.delivery.receivedAt ?? "—"}{j.delivery.receiver ? ` · ${j.delivery.receiver}` : ""}</dd>
                        <dt>Service Report</dt><dd>{j.delivery.reports.join(", ") || "—"}</dd>
                        {j.delivery.note && <><dt>หมายเหตุส่งมอบ</dt><dd>{j.delivery.note}</dd></>}
                      </dl>
                      <h4 style={{ margin: "20px 0 0" }}>เอกสารที่ผูกกับงาน</h4>
                      <table className="mini">
                        <thead><tr><th>ชนิด</th><th>เลขที่</th><th>วันที่</th><th className="r">ยอดรวม</th><th>สถานะ</th></tr></thead>
                        <tbody>
                          {j.docs.length === 0 && <tr><td colSpan={5} className="muted">ยังไม่มีเอกสาร</td></tr>}
                          {j.docs.map((x) => <tr key={x.id}><td>{KIND_LABEL[x.kind]}</td><td>{x.number}</td><td>{x.date}</td><td className="r">{fmt(x.total)}</td><td>{x.status}</td></tr>)}
                        </tbody>
                      </table>
                      <h4 style={{ margin: "20px 0 0" }}>ประวัติงาน</h4>
                      <table className="mini">
                        <thead><tr><th>เวลา</th><th>เรื่อง</th><th>จาก</th><th>เป็น</th><th>หมายเหตุ / โดย</th></tr></thead>
                        <tbody>
                          {j.events.length === 0 && <tr><td colSpan={5} className="muted">ยังไม่มีประวัติ (เริ่มบันทึกตั้งแต่การแก้ไขครั้งถัดไป)</td></tr>}
                          {j.events.map((e) => <tr key={e.id}><td>{e.at}</td><td>{e.kind}</td><td>{e.from}</td><td>{e.to}</td><td>{e.note}<div className="small muted">{e.by}</div></td></tr>)}
                        </tbody>
                      </table>
                      {(can.edit || can.delete) && (
                        <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
                          {can.edit && j.status !== "CLOSED" && <FormModal trigger="แก้ไขงาน" triggerClass="btn" title="แก้ไขงาน" fields={fields} action={saveJob} hidden={{ id: j.id }} initial={j.raw} />}
                          {can.edit && j.status !== "CLOSED" && <FormModal trigger="ส่งของ / เซ็นรับ" triggerClass="btn" title={`ส่งของ / เซ็นรับ — ${j.title}`} fields={deliveryFields(reportsBy[j.customerId] ?? [])} action={saveDelivery} hidden={{ id: j.id }} initial={j.deliveryRaw} />}
                          {can.delete && <ActionButton label="ลบงาน" className="btn danger" danger run={deleteJob.bind(null, j.id)} confirm={`ลบงาน "${j.title}"? ลบแล้วกู้คืนไม่ได้`} />}
                        </div>
                      )}
                    </ViewModal>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

// เนื้อหาหน้าอยู่ใน <Suspense> ของหน้าเอง (Next 16: อ่าน session/ข้อมูลภายใน Suspense → เปลี่ยนหน้าได้ทันที)
export default function JobsPage(props: Parameters<typeof JobsPageContent>[0]) {
  return (
    <Suspense fallback={<p className="muted" style={{ padding: 24 }}>กำลังโหลด...</p>}>
      <JobsPageContent {...props} />
    </Suspense>
  );
}
