"use server";
import { controlPerms } from "@/lib/control/session";
import { prisma } from "@/lib/control/db";

/** สรุปจำนวนข้อมูลในแต่ละตาราง + รายการที่ควรตรวจ */
export async function getDataSummary() {
  // ไม่มีสิทธิ์ → null (ไม่ throw: ไม่มี error boundary รับ error ของ action)
  const perms = await controlPerms();
  if (!perms.view) return null;
  const [customers, suppliers, products, quotations, serviceReports, jobs, documents, journal, files, noCustomerQt, unpaidOverdue, jobsNoPo, docsNoJob] = await Promise.all([
    prisma.customer.count(), prisma.supplier.count(), prisma.product.count(), prisma.quotation.count(), prisma.serviceReport.count(),
    prisma.job.count(), prisma.document.count(), prisma.journalEntry.count(), prisma.file.count(),
    prisma.quotation.count({ where: { customerId: null } }),
    prisma.document.count({ where: { kind: "TAX_INVOICE", status: { in: ["PENDING", "APPROVED"] }, dueDate: { lt: new Date() } } }),
    prisma.job.count({ where: { poNumber: null, status: { not: "CLOSED" } } }),
    prisma.document.count({ where: { jobId: null, kind: { in: ["TAX_INVOICE", "PURCHASE_ORDER"] } } }),
  ]);
  return {
    // ปุ่มดาวน์โหลดไฟล์สำรองทั้งหมด = เจ้าของระบบเท่านั้น (ตรงกับ /api/control-company/export/all)
    canExportAll: perms.owner,
    counts: [
      ["ลูกค้า", customers], ["ผู้จำหน่าย", suppliers], ["สินค้า", products], ["ใบเสนอราคา", quotations], ["Service Report", serviceReports],
      ["งาน / PO", jobs], ["เอกสารขาย / ซื้อ / ค่าใช้จ่าย", documents], ["สมุดรายวัน", journal], ["ไฟล์ใน SharePoint", files],
    ] as [string, number][],
    checks: [
      ["ใบเสนอราคาที่ไม่มีลูกค้า", noCustomerQt], ["ใบกำกับภาษีเกินกำหนดชำระ", unpaidOverdue],
      ["งานที่ยังไม่มีเลข PO", jobsNoPo], ["ใบกำกับภาษี / ใบสั่งซื้อที่ยังไม่ผูกงาน", docsNoJob],
    ] as [string, number][],
  };
}
