import { prisma } from "@/lib/control/db";
import { getSharePoint, getStorageSettings } from "@/lib/microsoft/settings";
import { getSiteAndDrive, rootFolder, uploadSmallFile } from "@/lib/control/graph";
import { renderPrintPdf } from "@/lib/control/pdf";
import { docFolder } from "@/lib/microsoft/storage-paths";
import { UserFacingError } from "@/lib/control/errors";

// เก็บ PDF ของทุกเอกสารที่มีหน้าพิมพ์ (/control-company/print/<kind>/<id>) ลง SharePoint หรือ OneDrive (ตามที่ตั้งค่าไว้)
// ไฟล์อยู่ที่ <Root path>/<path ย่อย>/[<ปี พ.ศ.>/[<เดือน 01–12>/]]<เลขเอกสาร>.pdf เช่น Quotations/2569/12/QT6912 - 003.pdf (ชื่อซ้ำ = เขียนทับด้วยฉบับล่าสุด)
// path ตั้งที่ หลังบ้าน › ตั้งค่าระบบ › ตั้งค่าการจัดเก็บข้อมูล
// เพิ่มหน้าพิมพ์ใหม่ → เพิ่มรายการใน PRINT_DOCS ด้วย ชื่อ key ต้องตรงกับโฟลเดอร์ใต้ /control-company/print/

type DocInfo = { number: string; yearBE: number; month: number }; // month = 1–12 (โฟลเดอร์ 01–12)

export const PRINT_DOCS: Record<string, { label: string; storage: "quotations" | "services" | "withholding"; find: (id: string) => Promise<DocInfo | null> }> = {
  quotations: {
    label: "ใบเสนอราคา",
    storage: "quotations",
    find: (id) => prisma.quotation.findUnique({ where: { id }, select: { number: true, yearBE: true, month: true } }), // QT6912 → 2569 / 12
  },
  services: {
    label: "Service Report",
    storage: "services",
    find: async (id) => {
      const r = await prisma.serviceReport.findUnique({ where: { id }, select: { number: true, date: true } });
      return r && { number: r.number, yearBE: r.date.getUTCFullYear() + 543, month: r.date.getUTCMonth() + 1 };
    },
  },
  wht: {
    label: "หนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ)",
    storage: "withholding",
    find: async (id) => {
      const r = await prisma.document.findFirst({ where: { id, kind: "WHT" }, select: { number: true, date: true } });
      return r && { number: r.number, yearBE: r.date.getUTCFullYear() + 543, month: r.date.getUTCMonth() + 1 };
    },
  },
};

/** ชื่อไฟล์ที่ SharePoint รับได้ (ห้าม " * : < > ? / \ | และช่องว่าง/จุดหัวท้าย) */
const safeName = (s: string) => s.replace(/["*:<>?/\\|#%]/g, "-").replace(/\s+/g, " ").trim().replace(/^\.+|\.+$/g, "") || "document";

export class ArchiveError extends UserFacingError {}

/** userKey = id ผู้ใช้ที่สั่งพิมพ์ (ใช้จำกัดจำนวนครั้งต่อผู้ใช้ใน renderPrintPdf) */
export async function archivePrintPdf(
  kind: string,
  id: string,
  sessionToken: string,
  userKey: string,
  uploaderEmail?: string,
  requestOrigin?: string, // origin ของคำขอ — Chrome บน Vercel เปิดหน้าพิมพ์ผ่านที่อยู่นี้
) {
  const def = Object.hasOwn(PRINT_DOCS, kind) ? PRINT_DOCS[kind] : null;
  if (!def || !/^[\w-]{1,64}$/.test(id)) throw new ArchiveError("ไม่รู้จักเอกสารนี้", 400);
  const store = await getStorageSettings();
  if (!store.autoArchive) return { skipped: true as const }; // ปิดการบันทึก PDF อัตโนมัติไว้
  const sp = await getSharePoint();
  if (!sp)
    throw new ArchiveError("ยังไม่ได้เชื่อมต่อ SharePoint / OneDrive — ตั้งค่าที่หลังบ้าน › ตั้งค่าระบบ › ตั้งค่า Key ต่างๆ", 409);
  if (!(await rootFolder()))
    throw new ArchiveError("ยังไม่ได้ตั้ง Root path ของระบบ — ตั้งค่าที่หลังบ้าน › ตั้งค่าระบบ › ตั้งค่าการจัดเก็บข้อมูล", 409);
  const doc = await def.find(id);
  if (!doc) throw new ArchiveError("ไม่พบเอกสาร", 404);

  const pdf = await renderPrintPdf(`/control-company/print/${kind}/${id}`, sessionToken, userKey, requestOrigin);
  const name = `${safeName(doc.number)}.pdf`;
  // <path ย่อย>/<ปี พ.ศ.>/<เดือน>/ — SharePoint สร้างโฟลเดอร์ที่ยังไม่มีให้เองตอนอัปโหลด
  const folder = docFolder(store.paths[def.storage], doc.yearBE, doc.month, store);
  const body = pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer;
  // ไฟล์ PDF ของเอกสารเดียวกันตั้งใจให้ทับฉบับเดิม (ชื่อไฟล์ = เลขเอกสาร ระบบตั้งเอง)
  const item = await uploadSmallFile(name, body, folder || "/", { conflict: "replace", contentType: "application/pdf" }); // "/" = Root path

  // บันทึกข้อมูลไฟล์ (ตาราง cc_files) ให้ค้นย้อนหลังได้
  const { driveId } = await getSiteAndDrive();
  const user = uploaderEmail ? await prisma.user.findUnique({ where: { email: uploaderEmail }, select: { id: true } }) : null;
  const meta = {
    driveId,
    name: item.name,
    mimeType: item.file?.mimeType ?? "application/pdf",
    size: item.size != null ? BigInt(item.size) : BigInt(pdf.byteLength),
    webUrl: item.webUrl ?? null,
    spModifiedAt: item.lastModifiedDateTime ? new Date(item.lastModifiedDateTime) : new Date(),
    uploadedById: user?.id ?? null,
  };
  await prisma.file.upsert({ where: { driveItemId: item.id }, create: { driveItemId: item.id, ...meta }, update: meta });

  return { name: item.name, folder, webUrl: item.webUrl ?? null, label: def.label, place: sp.label };
}
