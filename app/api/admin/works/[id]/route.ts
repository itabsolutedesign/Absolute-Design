import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { actorOf, adminApi } from "@/lib/admin-api";
import { audit, fieldsOf } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { parseWorkInput, publishProblem } from "@/lib/works";
import { WORKS_TAG, toWork } from "@/lib/repo/works";

const bad = (message: string, status = 400) => NextResponse.json({ message }, { status });
type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const auth = await adminApi("website", "edit");
  if (auth.denied) return auth.denied;
  const { id } = await params;
  const work = await prisma.work.findUnique({ where: { id } });
  if (!work) return bad("ไม่พบผลงาน", 404);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("ข้อมูลไม่ถูกต้อง");

  // ส่งมาเฉพาะบางฟิลด์ได้ (เช่น { isPublished: false }) ที่เหลือใช้ค่าเดิม
  const parsed = parseWorkInput({ ...toWork(work), ...body });
  if (!parsed.ok) return bad(parsed.message);
  const problem = parsed.data.isPublished && !work.isPublished ? publishProblem(parsed.data) : null;
  if (problem) return bad(problem);
  if (await prisma.work.findFirst({ where: { slug: parsed.data.slug, id: { not: id } } }))
    return bad("ลิงก์ (slug) นี้ถูกใช้แล้ว");
  const updated = await prisma.work.update({ where: { id }, data: parsed.data });
  await audit("work.update", { actor: actorOf(auth.admin), target: id, detail: { slug: updated.slug, fields: fieldsOf(body) } });
  revalidateTag(WORKS_TAG, { expire: 0 });
  return NextResponse.json(toWork(updated));
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const auth = await adminApi("website", "delete");
  if (auth.denied) return auth.denied;
  const { id } = await params;
  const before = await prisma.work.findUnique({ where: { id }, select: { title: true, slug: true } });
  const r = await prisma.work.deleteMany({ where: { id } });
  if (r.count === 0) return bad("ไม่พบผลงาน", 404);
  await audit("work.delete", { actor: actorOf(auth.admin), target: id, detail: { ...before } });
  revalidateTag(WORKS_TAG, { expire: 0 });
  return NextResponse.json({ ok: true });
}
