import { NextRequest, NextResponse } from "next/server";
import { adminApi, actorOf } from "@/lib/admin-api";
import { hasPerm } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { listManaged, uploadManaged } from "@/lib/control/graph";
import { checkUpload } from "@/lib/control/file-types";
import { filesFail as fail } from "@/lib/control/files-api";

// หลังบ้าน › จัดการไฟล์ (File Manager) — ไฟล์ใน SharePoint / OneDrive ใต้ Root path ของระบบ
// สิทธิ์ใช้ของเมนู "ระบบควบคุมบริษัท": ดู = รายการ/ดาวน์โหลด · เพิ่ม = อัปโหลด/สร้างโฟลเดอร์ · แก้ไข = เปลี่ยนชื่อ · ลบ = ลบ

const MAX_UPLOAD = 4 * 1024 * 1024; // Graph simple upload รับไม่เกิน 4MB

// GET /api/admin/files?id=<folderId>|folder=เอกสาร/2569 → { root, folder, folderId, items[], can } (can = ใช้ซ่อนปุ่ม — ทุก API ตรวจสิทธิ์ซ้ำ)
export async function GET(req: NextRequest) {
  const g = await adminApi("control", "view");
  if (g.denied) return g.denied;
  const can = {
    create: hasPerm(g.admin, "control", "create"),
    edit: hasPerm(g.admin, "control", "edit"),
    delete: hasPerm(g.admin, "control", "delete"),
  };
  try {
    return NextResponse.json({ ...(await listManaged(req.nextUrl.searchParams.get("folder") ?? "", req.nextUrl.searchParams.get("id") ?? "")), can });
  } catch (e) {
    return fail("list", e);
  }
}

// POST /api/admin/files (multipart/form-data: file, folder) → อัปโหลด 1 ไฟล์ (ชื่อซ้ำ = SharePoint ตั้งชื่อใหม่)
export async function POST(req: NextRequest) {
  const g = await adminApi("control", "create");
  if (g.denied) return g.denied;
  try {
    const form = await req.formData();
    const file = form.get("file");
    const folder = String(form.get("folder") ?? "");
    const folderId = String(form.get("folderId") ?? "");
    if (!(file instanceof File)) return NextResponse.json({ message: "กรุณาเลือกไฟล์" }, { status: 400 });
    if (file.size > MAX_UPLOAD) return NextResponse.json({ message: `ไฟล์ "${file.name}" ใหญ่เกิน 4MB` }, { status: 413 });
    const body = await file.arrayBuffer();
    const checked = checkUpload(file.name, body);
    if (!checked.ok) return NextResponse.json({ message: `${file.name}: ${checked.error}` }, { status: 400 });
    const item = await uploadManaged(folder, checked.name, body, checked.mime, folderId || undefined);
    await audit("files.upload", { actor: actorOf(g.admin), target: item.id, detail: { folder, name: item.name, size: body.byteLength } });
    return NextResponse.json({ id: item.id, name: item.name }, { status: 201 });
  } catch (e) {
    return fail("upload", e);
  }
}
