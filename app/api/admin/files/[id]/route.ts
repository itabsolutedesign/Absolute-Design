import { NextRequest, NextResponse } from "next/server";
import { adminApi, actorOf } from "@/lib/admin-api";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/control/db";
import { deleteManaged, renameManaged } from "@/lib/control/graph";
import { filesFail as fail } from "@/lib/control/files-api";

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/admin/files/{id} { name } → เปลี่ยนชื่อไฟล์/โฟลเดอร์
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const g = await adminApi("control", "edit");
  if (g.denied) return g.denied;
  const { id } = await params;
  try {
    const body = (await req.json().catch(() => ({}))) as { name?: unknown };
    const item = await renameManaged(id, typeof body.name === "string" ? body.name : "");
    // ชื่อไฟล์ที่ระบบจำไว้ (cc_files) ให้ตรงกับ SharePoint
    if (!item.folder) await prisma.file.updateMany({ where: { driveItemId: id }, data: { name: item.name } });
    await audit("files.rename", { actor: actorOf(g.admin), target: id, detail: { name: item.name } });
    return NextResponse.json({ id: item.id, name: item.name });
  } catch (e) {
    return fail("rename", e);
  }
}

// DELETE /api/admin/files/{id} → ลบไฟล์/โฟลเดอร์ (ไปที่ถังรีไซเคิลของ SharePoint)
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const g = await adminApi("control", "delete");
  if (g.denied) return g.denied;
  const { id } = await params;
  try {
    const item = await deleteManaged(id);
    if (!item.folder) await prisma.file.deleteMany({ where: { driveItemId: id } });
    await audit("files.delete", { actor: actorOf(g.admin), target: id, detail: { name: item.name, folder: Boolean(item.folder) } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail("delete", e);
  }
}
