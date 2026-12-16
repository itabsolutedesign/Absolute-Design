import { NextResponse } from "next/server";
import { actorOf, adminApi } from "@/lib/admin-api";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { CARRIERS, TRANSITIONS, type OrderAction } from "@/lib/orders";
import { findOrder, orderInclude, toOrder } from "@/lib/repo/orders";

const bad = (message: string, status = 400) => NextResponse.json({ message }, { status });

// body: { action: "confirm_payment" | "ship" | "complete" | "cancel", carrier?, trackingNo? }
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // ยืนยันชำระเงิน / จัดส่ง / สำเร็จ / ยกเลิก = แก้ไขคำสั่งซื้อ
  const auth = await adminApi("orders", "edit");
  if (auth.denied) return auth.denied;
  const admin = auth.admin;
  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId)) return bad("ไม่พบคำสั่งซื้อ", 404);
  const order = await findOrder(orderId);
  if (!order) return bad("ไม่พบคำสั่งซื้อ", 404);

  const body = await req.json().catch(() => null);
  const action = body?.action as OrderAction | undefined;
  const rule = action && TRANSITIONS[action];
  if (!rule) return bad("การดำเนินการไม่ถูกต้อง");
  if (!rule.from.includes(order.status))
    return bad("สถานะปัจจุบันของคำสั่งซื้อไม่รองรับการดำเนินการนี้", 409);

  let shipping = {};
  if (action === "ship") {
    const carrier = String(body.carrier ?? "");
    const trackingNo = String(body.trackingNo ?? "").trim();
    if (!(CARRIERS as readonly string[]).includes(carrier)) return bad("กรุณาเลือกขนส่ง");
    if (!/^[A-Za-z0-9-]{6,30}$/.test(trackingNo))
      return bad("เลขพัสดุต้องเป็นตัวอักษรหรือตัวเลข 6–30 ตัว");
    shipping = { carrier, trackingNo };
  }

  // อัปเดตเฉพาะเมื่อสถานะยังเป็นค่าเดิม (กันสองคนกดพร้อมกัน)
  const updated = await prisma.$transaction(async (tx) => {
    const r = await tx.order.updateMany({
      where: { id: orderId, status: order.status },
      data: { status: rule.to, ...shipping },
    });
    if (r.count === 0) return null;
    await tx.orderStatusHistory.create({
      data: { orderId, status: rule.to, changedById: admin.id },
    });
    return tx.order.findUnique({ where: { id: orderId }, include: orderInclude });
  });
  if (!updated) return bad("คำสั่งซื้อนี้ถูกเปลี่ยนสถานะไปแล้ว กรุณาโหลดหน้าใหม่", 409);
  await audit("order.status", {
    actor: actorOf(admin),
    target: String(orderId),
    detail: { action, from: order.status, to: rule.to, ...(action === "ship" ? shipping : {}) },
  });
  return NextResponse.json(toOrder(updated));
}

// ลบคำสั่งซื้อ (รายการสินค้าและประวัติสถานะถูกลบตามด้วย onDelete: Cascade) — ย้อนกลับไม่ได้
// ไม่คืนสต็อก: การสั่งซื้อ/ยกเลิกในระบบนี้ไม่ได้ตัดหรือคืนสต็อกสินค้า
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await adminApi("orders", "delete");
  if (auth.denied) return auth.denied;
  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId)) return bad("ไม่พบคำสั่งซื้อ", 404);
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { customerName: true, status: true, shippingFee: true, items: { select: { price: true, qty: true } } },
  });
  if (!order) return bad("ไม่พบคำสั่งซื้อ", 404);
  const r = await prisma.order.deleteMany({ where: { id: orderId } });
  if (r.count === 0) return bad("ไม่พบคำสั่งซื้อ", 404);
  const total = order.items.reduce((a, i) => a + Number(i.price) * i.qty, 0) + Number(order.shippingFee);
  await audit("order.delete", {
    actor: actorOf(auth.admin),
    target: String(orderId),
    detail: { customer: order.customerName, status: order.status, total },
  });
  return NextResponse.json({ ok: true });
}
