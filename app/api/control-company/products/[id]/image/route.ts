import { controlApiDenied } from "@/lib/control/session";
import { prisma as cc } from "@/lib/control/db";
import { prisma } from "@/lib/prisma";

// GET /api/control-company/products/{id}/image?m={mediaId} → รูปสินค้า (ต้อง login + สิทธิ์ดูระบบควบคุมบริษัท)
// เสิร์ฟได้ทั้งรูปภายใน (isPublic = false) และรูปที่เผยแพร่แล้ว
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await controlApiDenied("view");
  if (denied) return denied;
  const { id } = await params;
  if (!/^[\w-]{1,64}$/.test(id)) return new Response("Not found", { status: 404 });
  const p = await cc.product.findUnique({ where: { id }, select: { imageIds: true } });
  // ?m= ต้องเป็นรูปของสินค้านี้เท่านั้น (ไม่มี ?m= = รูปหลัก)
  const want = new URL(req.url).searchParams.get("m") ?? p?.imageIds[0];
  if (!p || !want || !p.imageIds.includes(want)) return new Response("Not found", { status: 404 });
  const m = await prisma.media.findUnique({ where: { id: want } });
  if (!m || !["image/png", "image/jpeg", "image/webp"].includes(m.mime)) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(m.data), {
    headers: {
      "Content-Type": m.mime,
      "Content-Length": String(m.size),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      // ?m= = id รูป (เปลี่ยนเมื่ออัปโหลดใหม่) · private = ไม่เก็บใน cache กลาง
      "Cache-Control": "private, max-age=86400",
    },
  });
}
