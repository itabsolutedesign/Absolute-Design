import { NextRequest, NextResponse } from "next/server";
import { adminApi, actorOf } from "@/lib/admin-api";
import { audit } from "@/lib/audit";
import { createManagedFolder } from "@/lib/control/graph";
import { filesFail as fail } from "@/lib/control/files-api";

// POST /api/admin/files/folders { parentId | parent, name } → สร้างโฟลเดอร์ใหม่ใต้ Root path
export async function POST(req: NextRequest) {
  const g = await adminApi("control", "create");
  if (g.denied) return g.denied;
  try {
    const body = (await req.json().catch(() => ({}))) as { parent?: unknown; parentId?: unknown; name?: unknown };
    const parent = typeof body.parent === "string" ? body.parent : "";
    const item = await createManagedFolder(parent, typeof body.name === "string" ? body.name : "", typeof body.parentId === "string" && body.parentId ? body.parentId : undefined);
    await audit("files.folder.create", { actor: actorOf(g.admin), target: item.id, detail: { parent, name: item.name } });
    return NextResponse.json({ id: item.id, name: item.name }, { status: 201 });
  } catch (e) {
    return fail("mkdir", e);
  }
}
