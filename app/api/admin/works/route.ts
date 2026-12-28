import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { actorOf, adminApi } from "@/lib/admin-api";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { parseWorkInput, publishProblem } from "@/lib/works";
import { WORKS_TAG, toWork } from "@/lib/repo/works";

const bad = (message: string, status = 400) => NextResponse.json({ message }, { status });

export async function GET() {
  const auth = await adminApi("website", "view");
  if (auth.denied) return auth.denied;
  const list = await prisma.work.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
  return NextResponse.json(list.map(toWork));
}

export async function POST(req: Request) {
  const auth = await adminApi("website", "create");
  if (auth.denied) return auth.denied;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("ข้อมูลไม่ถูกต้อง");
  const parsed = parseWorkInput(body);
  if (!parsed.ok) return bad(parsed.message);
  const problem = parsed.data.isPublished ? publishProblem(parsed.data) : null;
  if (problem) return bad(problem);
  if (await prisma.work.findUnique({ where: { slug: parsed.data.slug } })) return bad("ลิงก์ (slug) นี้ถูกใช้แล้ว");
  const work = await prisma.work.create({ data: parsed.data });
  await audit("work.create", { actor: actorOf(auth.admin), target: work.id, detail: { slug: work.slug } });
  revalidateTag(WORKS_TAG, { expire: 0 });
  return NextResponse.json(toWork(work), { status: 201 });
}
