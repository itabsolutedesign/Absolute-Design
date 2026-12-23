"use server";
import { controlUser, deniedMessage } from "@/lib/control/session";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import type { ControlDb, WarrantyStatus } from "@/lib/control/db";
import { prisma } from "@/lib/control/db";
import { UserFacingError } from "@/lib/control/errors";
import { dateOf, field, optDate, optId, optText } from "@/lib/control/validate";
import { fail, ok, prismaError } from "./util";
import { SR_CASE_TYPES, SR_DURATION_UNITS, SR_MACHINE_STATUS, SR_SERVICE_TYPES } from "@/lib/control/forms";

const vals = (xs: { value: string }[]) => xs.map((x) => x.value);
/** จังหวัดจากที่อยู่ลูกค้า (ตามต้นแบบ: สถานที่ว่าง = จังหวัด) */
function provinceOf(address: string | null | undefined) {
  if (!address) return null;
  const m = address.match(/(?:จ\.|จังหวัด)\s*([^\s\d,]+)/) ?? address.match(/(กรุงเทพ(?:มหานคร|ฯ)?)/);
  return m ? m[1] : null;
}
function addMonths(d: Date, months: number) {
  const x = new Date(d);
  x.setUTCMonth(x.getUTCMonth() + months);
  x.setUTCDate(x.getUTCDate() - 1);
  return x;
}

const W: WarrantyStatus[] = ["UNKNOWN", "IN_WARRANTY", "EXPIRED"];
const NUMBER_RE = /^[\w./-]{1,40}$/;
const MAX_IMPORT_ROWS = 5000;
const MAX_IMPORT_BYTES = 10 * 1024 * 1024;

async function nextNumber(date: Date, db: Pick<ControlDb, "serviceReport"> = prisma) {
  const prefix = `SR${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}-`;
  const last = await db.serviceReport.findFirst({ where: { number: { startsWith: prefix } }, orderBy: { number: "desc" }, select: { number: true } });
  const seq = last ? Number(last.number.slice(prefix.length)) + 1 : 1;
  return `${prefix}${String(seq).padStart(3, "0")}`;
}

/** ช่องข้อความของ Service Report (ใช้ทั้งฟอร์มและไฟล์นำเข้า) — throw UserFacingError ถ้าไม่ถูกต้อง */
function reportText(v: { jobTitle: unknown; partNo: unknown; serialNo: unknown; problem: unknown }, prefix = "") {
  return {
    jobTitle: optText(v.jobTitle, `${prefix}งาน / เครื่องจักร / อะไหล่`, 500),
    partNo: optText(v.partNo, `${prefix}Part No.`, 100),
    serialNo: optText(v.serialNo, `${prefix}Serial No.`, 100),
    problem: optText(v.problem, `${prefix}ปัญหา`, 5000),
  };
}

export async function saveServiceReport(fd: FormData) {
  const rawId = field(fd, "id");
  const level = rawId ? "edit" : "create";
  if (!(await controlUser(level))) return fail(deniedMessage(level));
  let input;
  try {
    const id = optId(rawId, "Service Report");
    const dateRaw = field(fd, "date")?.trim();
    if (!dateRaw) return fail("กรุณาเลือกวันที่");
    const customerId = optId(field(fd, "customerId")?.trim(), "ลูกค้า");
    if (!customerId) return fail("กรุณาเลือกลูกค้า");
    input = {
      id, customerId,
      date: dateOf(dateRaw, "วันที่"),
      quotationId: optId(field(fd, "quotationId")?.trim(), "ใบเสนอราคา"),
      warranty: field(fd, "warranty")?.trim() || "UNKNOWN",
      warrantyUntil: optDate(field(fd, "warrantyUntil")?.trim(), "วันที่สิ้นสุดประกัน"),
      number: optText(field(fd, "number"), "เลข Report", 40),
      mode: field(fd, "mode")?.trim() === "digital" ? "digital" : "scan",
      machineName: optText(field(fd, "machineName"), "Machine Name", 200),
      machineSerial: optText(field(fd, "machineSerial"), "Machine Serial", 100),
      machineType: optText(field(fd, "machineType"), "Machine Type", 100),
      location: optText(field(fd, "location"), "สถานที่", 200),
      engineer: optText(field(fd, "engineer"), "Engineer", 100),
      durationValue: optText(field(fd, "durationValue"), "ระยะเวลาทำงาน", 20),
      durationUnit: optText(field(fd, "durationUnit"), "หน่วย", 10),
      machineStatus: optText(field(fd, "machineStatus"), "สถานะเครื่อง", 100),
      serviceType: optText(field(fd, "serviceType"), "ประเภทงานบริการ", 50),
      caseType: optText(field(fd, "caseType"), "ประเภทเคส", 50),
      jobId: optId(field(fd, "jobId")?.trim(), "งาน"),
      previousReportId: optId(field(fd, "previousReportId")?.trim(), "Report ก่อนหน้า"),
      work: optText(field(fd, "work"), "รายละเอียดการบริการ", 10000),
      recommendation: optText(field(fd, "recommendation"), "ข้อแนะนำ", 5000),
      warrantyStart: optDate(field(fd, "warrantyStart")?.trim(), "วันเริ่มประกัน"),
      warrantyMonths: optText(field(fd, "warrantyMonths"), "ระยะประกัน", 3),
      warrantyTerms: optText(field(fd, "warrantyTerms"), "เงื่อนไขการรับประกัน", 3000),
      printWarranty: !!field(fd, "printWarranty"),
      ...reportText({ jobTitle: field(fd, "jobTitle"), partNo: field(fd, "partNo"), serialNo: field(fd, "serialNo"), problem: field(fd, "problem") }),
    };
  } catch (e) {
    if (e instanceof UserFacingError) return fail(e.message);
    return prismaError(e);
  }
  const { id, date, customerId, quotationId, jobTitle, jobId, previousReportId } = input;
  if (!jobTitle) return fail("กรุณากรอกชื่องาน");
  let warranty = input.warranty as WarrantyStatus;
  if (!W.includes(warranty)) return fail("สถานะประกันไม่ถูกต้อง");
  // ตัวเลือกต้องอยู่ในรายการ
  if (input.durationUnit && !vals(SR_DURATION_UNITS).includes(input.durationUnit)) return fail("หน่วยระยะเวลาไม่ถูกต้อง");
  if (input.machineStatus && !vals(SR_MACHINE_STATUS).includes(input.machineStatus)) return fail("สถานะเครื่องไม่ถูกต้อง");
  if (input.serviceType && !vals(SR_SERVICE_TYPES).includes(input.serviceType)) return fail("ประเภทงานบริการไม่ถูกต้อง");
  if (input.caseType && !vals(SR_CASE_TYPES).includes(input.caseType)) return fail("ประเภทเคสไม่ถูกต้อง");
  const dv = input.durationValue ? Number(input.durationValue) : null;
  if (dv != null && (!Number.isFinite(dv) || dv <= 0 || dv > 100000)) return fail("ระยะเวลาทำงานต้องเป็นตัวเลขมากกว่า 0");
  if (dv != null && !input.durationUnit) return fail("กรุณาเลือกหน่วยของระยะเวลาทำงาน");
  const duration = dv != null ? `${dv} ${input.durationUnit}` : null;
  if (input.mode === "digital" && !input.work) return fail("รูปแบบ สร้างรายงานในระบบ ต้องกรอกรายละเอียดการตรวจ / บริการ");
  // ประกัน: เริ่ม + ระยะ → วันสิ้นสุด · สถานะคำนวณจากวันนี้
  const months = input.warrantyMonths ? Number(input.warrantyMonths) : null;
  if (months != null && ![3, 6, 12].includes(months)) return fail("ระยะประกันต้องเป็น 3, 6 หรือ 12 เดือน");
  if (months && !input.warrantyStart) return fail("กรุณาระบุวันเริ่มประกัน");
  const warrantyUntil = months && input.warrantyStart ? addMonths(input.warrantyStart, months) : input.warrantyUntil;
  if (input.warrantyStart && warrantyUntil && warrantyUntil < input.warrantyStart) return fail("วันสิ้นสุดประกันต้องไม่ก่อนวันเริ่ม");
  if (warrantyUntil && (input.warrantyStart || months)) warranty = warrantyUntil >= new Date(new Date().toISOString().slice(0, 10)) ? "IN_WARRANTY" : "EXPIRED";
  if (warranty === "IN_WARRANTY" && !warrantyUntil) return fail("กรุณาระบุวันที่สิ้นสุดประกัน");
  // ใบเสนอราคา / งาน / Report ก่อนหน้า ต้องเป็นของลูกค้าเดียวกัน
  let location = input.location;
  try {
    const [cust, qt, job, prev] = await Promise.all([
      prisma.customer.findUnique({ where: { id: customerId }, select: { address: true } }),
      quotationId ? prisma.quotation.findUnique({ where: { id: quotationId }, select: { customerId: true } }) : null,
      jobId ? prisma.job.findUnique({ where: { id: jobId }, select: { customerId: true } }) : null,
      previousReportId ? prisma.serviceReport.findUnique({ where: { id: previousReportId }, select: { customerId: true, previousReportId: true } }) : null,
    ]);
    if (!cust) return fail("ไม่พบลูกค้า");
    if (quotationId && (!qt || (qt.customerId && qt.customerId !== customerId))) return fail("ใบเสนอราคาต้องเป็นของลูกค้าเดียวกัน");
    if (jobId && (!job || job.customerId !== customerId)) return fail("งาน / PO ต้องเป็นของลูกค้าเดียวกัน");
    if (previousReportId) {
      if (previousReportId === id) return fail("เลือก Report ตัวเองเป็น Report ก่อนหน้าไม่ได้");
      if (!prev || prev.customerId !== customerId) return fail("Report ก่อนหน้าต้องเป็นของลูกค้าเดียวกัน");
      // กันวนซ้ำ: เดินย้อนสายก่อนหน้าไม่เกิน 50 ขั้น
      let cur = prev.previousReportId, hops = 0;
      while (cur && hops++ < 50) {
        if (cur === id) return fail("Report ก่อนหน้าทำให้เกิดการอ้างอิงวนซ้ำ");
        cur = (await prisma.serviceReport.findUnique({ where: { id: cur }, select: { previousReportId: true } }))?.previousReportId ?? null;
      }
    }
    location ??= provinceOf(cust.address);
  } catch (e) { return prismaError(e); }
  if (input.number && !NUMBER_RE.test(input.number)) return fail("เลข Report ไม่ถูกต้อง");
  const number = input.number ?? (id ? null : await nextNumber(date));
  const data = {
    ...(number ? { number } : {}), date, customerId, quotationId, jobTitle,
    partNo: input.partNo, serialNo: input.serialNo, problem: input.problem, warranty, warrantyUntil,
    mode: input.mode, machineName: input.machineName, machineSerial: input.machineSerial, machineType: input.machineType,
    location, engineer: input.engineer, duration, machineStatus: input.machineStatus, serviceType: input.serviceType,
    caseType: input.caseType, jobId, previousReportId, work: input.work, recommendation: input.recommendation,
    warrantyStart: input.warrantyStart, warrantyMonths: months, warrantyTerms: input.warrantyTerms, printWarranty: input.printWarranty,
  };
  try {
    if (id) await prisma.serviceReport.update({ where: { id }, data });
    else await prisma.serviceReport.create({ data: { ...data, number: number! } });
  } catch (e) { return prismaError(e, `เลข Report ${number} มีอยู่แล้ว`); }
  revalidatePath("/control-company/services");
  return ok();
}

export async function deleteServiceReport(id: string) {
  const me = await controlUser("delete");
  if (!me) return fail(deniedMessage("delete"));
  if (typeof id !== "string" || !/^[\w-]{1,64}$/.test(id)) return fail("ไม่พบรายการนี้");
  try {
    const refs = await prisma.serviceReport.count({ where: { previousReportId: id } });
    if (refs) return fail(`ลบไม่ได้ มี Report อื่น ${refs} ใบอ้างอิงเป็น Report ก่อนหน้า`);
    await prisma.file.updateMany({ where: { serviceReportId: id }, data: { serviceReportId: null } });
    const r = await prisma.serviceReport.delete({ where: { id }, select: { number: true } });
    await audit("control.service.delete", { actor: { id: me.id, email: me.email }, target: id, detail: { number: r.number } });
  } catch (e) { return prismaError(e); }
  revalidatePath("/control-company/services");
  return ok();
}

/** นำเข้าไฟล์สำรอง (JSON ที่ได้จากปุ่มสำรอง) — เลขซ้ำจะอัปเดตทับ
 *  ตรวจทุกแถวก่อน แล้วบันทึกใน transaction เดียว (สำเร็จทั้งหมด หรือไม่บันทึกเลย) */
export async function importServiceReports(fd: FormData) {
  // นำเข้า = สร้างรายการใหม่ และอัปเดตทับรายการเลขซ้ำ
  if (!(await controlUser("create"))) return fail(deniedMessage("create"));
  if (!(await controlUser("edit"))) return fail(deniedMessage("edit"));
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("กรุณาเลือกไฟล์สำรอง (.json)");
  if (file.size > MAX_IMPORT_BYTES) return fail("ไฟล์สำรองใหญ่เกิน 10 MB");
  let data: unknown;
  try { data = JSON.parse(await file.text()); } catch { return fail("ไฟล์ไม่ใช่ JSON ที่ถูกต้อง"); }
  const backup = data as { version?: unknown; serviceReports?: unknown } | null;
  if (!backup || typeof backup !== "object" || backup.version !== 1 || !Array.isArray(backup.serviceReports)) return fail("รูปแบบไฟล์สำรองไม่ถูกต้อง");
  const list: unknown[] = backup.serviceReports;
  if (list.length > MAX_IMPORT_ROWS) return fail(`ไฟล์สำรองมีมากกว่า ${MAX_IMPORT_ROWS.toLocaleString()} รายการ`);

  const customers = new Map((await prisma.customer.findMany({ select: { id: true, code: true } })).map((c) => [c.code, c.id]));
  const quotations = new Map((await prisma.quotation.findMany({ select: { id: true, number: true } })).map((q) => [q.number, q.id]));

  // ตรวจทุกแถวก่อน — ผิดแถวเดียวไม่บันทึกอะไรเลย (แจ้งเลขแถว)
  type Row = { number: string; date: Date; customerId: string; quotationId: string | null; jobTitle: string; partNo: string | null; serialNo: string | null; problem: string | null; warranty: WarrantyStatus; warrantyUntil: Date | null };
  const rows: Row[] = [];
  const seen = new Set<string>();
  const skipped: string[] = [];
  for (let i = 0; i < list.length; i++) {
    const at = `แถวที่ ${i + 1}: `;
    const raw = list[i];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail(`${at}ข้อมูลไม่ถูกต้อง`);
    const r = raw as Record<string, unknown>;
    try {
      if (typeof r.number !== "string" || !NUMBER_RE.test(r.number.trim())) throw new UserFacingError(`${at}เลข Report ไม่ถูกต้อง`);
      const number = r.number.trim();
      if (seen.has(number)) throw new UserFacingError(`${at}เลข Report ${number} ซ้ำในไฟล์`);
      seen.add(number);
      if (typeof r.customerCode !== "string" || !r.customerCode.trim()) throw new UserFacingError(`${at}ไม่มีรหัสลูกค้า`);
      const date = dateOf(r.date, `${at}วันที่`);
      const text = reportText({ jobTitle: r.jobTitle, partNo: r.partNo, serialNo: r.serialNo, problem: r.problem }, at);
      if (!text.jobTitle) throw new UserFacingError(`${at}ไม่มีงาน / เครื่องจักร / อะไหล่`);
      if (r.quotationNumber != null && typeof r.quotationNumber !== "string") throw new UserFacingError(`${at}เลขใบเสนอราคาไม่ถูกต้อง`);
      if (r.warranty != null && typeof r.warranty !== "string") throw new UserFacingError(`${at}สถานะประกันไม่ถูกต้อง`);
      const customerId = customers.get(r.customerCode.trim());
      if (!customerId) { skipped.push(number); continue; } // ไม่พบลูกค้า → ข้าม (พฤติกรรมเดิม)
      rows.push({
        number, date, customerId, quotationId: r.quotationNumber ? quotations.get(r.quotationNumber) ?? null : null,
        jobTitle: text.jobTitle, partNo: text.partNo, serialNo: text.serialNo, problem: text.problem,
        warranty: W.includes(r.warranty as WarrantyStatus) ? (r.warranty as WarrantyStatus) : "UNKNOWN",
        warrantyUntil: optDate(r.warrantyUntil, `${at}วันที่สิ้นสุดประกัน`),
      });
    } catch (e) {
      if (e instanceof UserFacingError) return fail(e.message.startsWith(at) ? e.message : `${at}${e.message}`);
      throw e;
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      for (const { number, ...row } of rows) {
        await tx.serviceReport.upsert({ where: { number }, create: { number, ...row }, update: row });
      }
    }, { timeout: 120_000 });
  } catch (e) {
    return prismaError(e, "เลข Report ซ้ำกับรายการที่บันทึกพร้อมกัน — กรุณาลองใหม่");
  }
  revalidatePath("/control-company/services");
  return ok(`นำเข้า ${rows.length} รายการ${skipped.length ? ` · ข้าม ${skipped.length} รายการ (ไม่พบลูกค้า): ${skipped.slice(0, 5).join(", ")}` : ""}`);
}
