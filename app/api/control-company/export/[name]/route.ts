import { getAdmin, getAdminWith } from "@/lib/admin-auth";
import { prisma } from "@/lib/control/db";
import type { DocKind } from "@/lib/control/db";
import { audit } from "@/lib/audit";

// สิทธิ์ส่งออกข้อมูล (ข้อมูลยกชุดออกจากระบบ จึงสูงกว่าการดูทีละรายการ)
// - CSV เอกสาร / สำรอง Service Report / สำรองใบเสนอราคา → ระบบควบคุมบริษัท › แก้ไข
// - all (ข้อมูลทุกตารางเป็น JSON) → เจ้าของระบบ (owner) เท่านั้น
// ทุกครั้งที่ส่งออกบันทึกลง admin_audit_logs

const DOC_KINDS: readonly DocKind[] = [
  "BILLING", "TAX_INVOICE", "RECEIPT", "CASH_SALE", "CREDIT_NOTE", "DEBIT_NOTE",
  "PURCHASE_ORDER", "RECEIVING", "EXPENSE", "WHT", "PAYMENT_VOUCHER",
];

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const stamp = () => new Date().toISOString().slice(0, 19).replace(/[-:T]/g, "");
const json = (name: string, data: unknown) =>
  new Response(JSON.stringify(data, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}-${stamp()}.json"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });

/**
 * ช่อง CSV ที่ปลอดภัยเมื่อเปิดใน Excel / Google Sheets (กัน CSV / formula injection)
 * - ค่าที่ขึ้นต้นด้วย = + - @ tab หรือ CR → เติม ' นำหน้า (ยกเว้นตัวเลขล้วน เช่น -12.50)
 * - ขึ้นบรรทัดในช่อง \r\n / \r → \n · ใส่ "…" ทุกช่อง และ escape " เป็น ""
 */
function csvCell(v: unknown) {
  let t = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+(\.\d+)?$/.test(t)) t = `'${t}`;
  t = t.replace(/\r\n?/g, "\n");
  return `"${t.replace(/"/g, '""')}"`;
}

// GET /api/control-company/export/{services|quotations|all|documents}?kind=TAX_INVOICE&ids=...
export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const me = await getAdmin();
  if (!me) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { name } = await params;
  const url = new URL(req.url);

  if (name === "all") {
    if (me.role !== "owner") return Response.json({ error: "ดาวน์โหลดไฟล์สำรองทั้งหมดได้เฉพาะเจ้าของระบบ" }, { status: 403 });
  } else if (!(await getAdminWith("control", "edit"))) {
    return Response.json({ error: "ไม่มีสิทธิ์ส่งออกข้อมูล (ต้องมีสิทธิ์แก้ไขระบบควบคุมบริษัท)" }, { status: 403 });
  }
  const actor = { id: me.id, email: me.email };

  if (name === "services") {
    const rows = await prisma.serviceReport.findMany({ orderBy: { number: "asc" }, include: { customer: { select: { code: true } }, quotation: { select: { number: true } }, files: { select: { name: true, webUrl: true, driveItemId: true } } } });
    await audit("control.export", { actor, target: "services", detail: { rows: rows.length } });
    return json("service-reports", {
      version: 1,
      serviceReports: rows.map((r) => ({
        number: r.number, date: iso(r.date), customerCode: r.customer.code, quotationNumber: r.quotation?.number ?? null, jobTitle: r.jobTitle,
        partNo: r.partNo, serialNo: r.serialNo, problem: r.problem, warranty: r.warranty, warrantyUntil: iso(r.warrantyUntil), files: r.files,
      })),
    });
  }

  if (name === "quotations") {
    const rows = await prisma.quotation.findMany({ orderBy: { number: "asc" }, include: { customer: { select: { code: true, name: true } }, items: { orderBy: { lineNo: "asc" } } } });
    await audit("control.export", { actor, target: "quotations", detail: { rows: rows.length } });
    return json("quotations", { version: 1, quotations: rows });
  }

  if (name === "all") {
    const [customers, suppliers, products, quotations, quotationItems, serviceReports, jobs, documents, documentItems, journalEntries, journalLines, files] = await Promise.all([
      prisma.customer.findMany(), prisma.supplier.findMany(), prisma.product.findMany(), prisma.quotation.findMany(), prisma.quotationItem.findMany(),
      prisma.serviceReport.findMany(), prisma.job.findMany(), prisma.document.findMany(), prisma.documentItem.findMany(),
      prisma.journalEntry.findMany(), prisma.journalLine.findMany(), prisma.file.findMany(),
    ]);
    await audit("control.export", { actor, target: "all", detail: { customers: customers.length, documents: documents.length, quotations: quotations.length } });
    return json("company-control-backup", {
      version: 1, exportedAt: new Date().toISOString(),
      data: { customers, suppliers, products, quotations, quotationItems, serviceReports, jobs, documents, documentItems, journalEntries, journalLines, files },
    });
  }

  if (name === "documents") {
    const kind = url.searchParams.get("kind") as DocKind | null;
    if (!kind || !DOC_KINDS.includes(kind)) return Response.json({ error: "ชนิดเอกสารไม่ถูกต้อง" }, { status: 400 });
    const ids = url.searchParams.getAll("ids").flatMap((x) => x.split(",")).filter(Boolean).slice(0, 5000);
    const rows = await prisma.document.findMany({ where: { kind, ...(ids.length ? { id: { in: ids } } : {}) }, orderBy: [{ date: "desc" }, { number: "desc" }] });
    await audit("control.export", { actor, target: `documents:${kind}`, detail: { rows: rows.length, selected: ids.length } });
    const head = ["วันที่", "เลขที่เอกสาร", "อ้างอิง", "ชื่อ", "หมวดหมู่", "ครบกำหนด", "ยอดก่อน VAT", "VAT", "ยอดรวม", "หัก ณ ที่จ่าย %", "ภาษีที่หัก", "แบบ ภ.ง.ด.", "สถานะ"];
    const lines = rows.map((r) => [iso(r.date), r.number, r.refs, r.partyName, r.category, iso(r.dueDate), r.subtotal, r.vat, r.total, r.whtRate, r.whtAmount, r.whtForm, r.status].map(csvCell).join(","));
    return new Response("﻿" + [head.map(csvCell).join(","), ...lines].join("\r\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${kind.toLowerCase()}-${stamp()}.csv"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return Response.json({ error: "not found" }, { status: 404 });
}
