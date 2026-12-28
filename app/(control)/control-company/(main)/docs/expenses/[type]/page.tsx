import { Suspense } from "react";
import { controlPerms } from "@/lib/control/session";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import DocTable from "@/components/control/docs/DocTable";
import { listDocuments, supplierOptions, jobSelectOptions, docRefOptions } from "@/lib/control/queries";
import { documentFields, docStatusOptions } from "@/lib/control/forms";
import { saveDocument, setDocumentStatus, deleteDocument, duplicateDocument, createDocumentFrom } from "@/lib/control/actions/documents";
import { DOC_FLOWS } from "@/lib/control/doc-flows";
import { EXPENSES, KIND } from "../../nav";


type SP = { q?: string; page?: string; status?: string; source?: string; from?: string; to?: string };

async function PageContent({ params, searchParams }: { params: Promise<{ type: string }>; searchParams: Promise<SP> }) {
  await connection(); // อ่านข้อมูลจริงทุกครั้ง (Next 16 cacheComponents)
  const can = await controlPerms();
  if (!can.view) return null; // ไม่มีสิทธิ์ → ไม่ดึงข้อมูล (layout แสดงข้อความแจ้ง)
  const [{ type }, sp] = await Promise.all([params, searchParams]);
  // Object.hasOwn: กัน type อย่าง "constructor" / "__proto__" ที่ไปเจอค่าใน prototype
  if (!Object.hasOwn(EXPENSES, type) || !Object.hasOwn(KIND, type)) notFound();
  const title = EXPENSES[type as keyof typeof EXPENSES];
  const kind = KIND[type];
  const isWht = kind === "WHT";
  const [{ rows, total, page, pages, sum }, parties, jobs, refOpts] = await Promise.all([listDocuments(kind, sp), supplierOptions(), jobSelectOptions(), docRefOptions(kind)]);
  return (
    <DocTable title={title} crumb="ค่าใช้จ่าย" kind={kind}
      partyLabel={isWht ? "ชื่อผู้ถูกหัก ณ ที่จ่าย / โปรเจ็ค" : "ชื่อผู้จำหน่าย / โปรเจ็ค"}
      dueLabel={type === "expenses" ? "หมวดหมู่" : isWht ? "แบบฟอร์ม" : "ครบกำหนด"}
      amountLabel={isWht ? "ภาษีที่หัก" : undefined} sumLabel={isWht ? "ภาษีที่หักรวม" : undefined}
      rows={rows} statuses={docStatusOptions(kind)}
      count={total} page={page} pages={pages} sum={sum} query={sp}
      fields={documentFields("expenses", kind, parties, jobs, refOpts)} save={saveDocument.bind(null, kind)}
      setStatus={setDocumentStatus} remove={deleteDocument} duplicate={duplicateDocument}
      can={{ create: can.create, edit: can.edit, delete: can.delete }}
      extraMenu={(r) => isWht
        ? [{ label: "พิมพ์หนังสือรับรอง 50 ทวิ", href: `/control-company/print/wht/${r.id}`, newTab: true }]
        : [{ label: "พิมพ์เอกสาร", href: `/control-company/print/doc/${r.id}`, newTab: true },
        ...(can.create && r.status !== "CANCELLED" && r.status !== "REJECTED" ? (DOC_FLOWS[kind] ?? []).map((f) => ({ label: f.label, run: createDocumentFrom.bind(null, r.id, f.kind), confirm: `${f.label}จาก ${r.no}?` })) : [])]} />
  );
}

// เนื้อหาหน้าอยู่ใน <Suspense> ของหน้าเอง (Next 16: อ่าน session/ข้อมูลภายใน Suspense → เปลี่ยนหน้าได้ทันที)
export default function Page(props: Parameters<typeof PageContent>[0]) {
  return (
    <Suspense fallback={<p className="muted" style={{ padding: 24 }}>กำลังโหลด...</p>}>
      <PageContent {...props} />
    </Suspense>
  );
}
