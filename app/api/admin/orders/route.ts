import { NextResponse } from "next/server";
import { actorOf, adminApi } from "@/lib/admin-api";
import { audit } from "@/lib/audit";
import { PAYMENT_LABEL, type PaymentMethod } from "@/lib/orders";
import { prisma } from "@/lib/prisma";
import { orderInclude, toOrder } from "@/lib/repo/orders";

export async function GET() {
  const auth = await adminApi("orders", "view");
  if (auth.denied) return auth.denied;
  // ใหม่สุดก่อน
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    include: orderInclude,
    take: 500,
  });
  return NextResponse.json(orders.map(toOrder));
}

const bad = (message: string, status = 400) => NextResponse.json({ message }, { status });
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max + 1) : "");
const MAX_PRICE = 99_999_999; // Decimal(12, 2)

// เพิ่มคำสั่งซื้อจากหลังบ้าน (เช่น ลูกค้าสั่งทางโทรศัพท์/LINE) → สถานะเริ่มต้น "รอชำระเงิน"
// body: { customer: { name, phone, address }, paymentMethod, shippingFee, items: [{ productId?, name, price, qty }] }
export async function POST(req: Request) {
  const auth = await adminApi("orders", "create");
  if (auth.denied) return auth.denied;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("ข้อมูลไม่ถูกต้อง");

  const name = str(body.customer?.name, 120);
  const phone = str(body.customer?.phone, 30);
  const address = str(body.customer?.address, 500);
  if (!name) return bad("กรุณากรอกชื่อลูกค้า");
  if (name.length > 120) return bad("ชื่อลูกค้ายาวเกิน 120 ตัวอักษร");
  if (!/^[0-9+\-\s()]{6,30}$/.test(phone)) return bad("เบอร์โทรไม่ถูกต้อง");
  if (!address) return bad("กรุณากรอกที่อยู่จัดส่ง");
  if (address.length > 500) return bad("ที่อยู่ยาวเกิน 500 ตัวอักษร");

  const paymentMethod = body.paymentMethod as PaymentMethod;
  if (!(paymentMethod in PAYMENT_LABEL)) return bad("กรุณาเลือกวิธีชำระเงิน");
  const shippingFee = Number(body.shippingFee ?? 0);
  if (!Number.isFinite(shippingFee) || shippingFee < 0 || shippingFee > MAX_PRICE) return bad("ค่าจัดส่งไม่ถูกต้อง");

  const rawItems: unknown[] = Array.isArray(body.items) ? body.items : [];
  if (!rawItems.length) return bad("กรุณาเพิ่มสินค้าอย่างน้อย 1 รายการ");
  if (rawItems.length > 50) return bad("สินค้าได้ไม่เกิน 50 รายการต่อคำสั่งซื้อ");
  const items: { productId: string | null; name: string; price: number; qty: number }[] = [];
  for (const [i, raw] of rawItems.entries()) {
    const it = (raw ?? {}) as Record<string, unknown>;
    const n = str(it.name, 200), price = Number(it.price), qty = Number(it.qty);
    const no = `รายการที่ ${i + 1}`;
    if (!n) return bad(`${no}: กรุณากรอกชื่อสินค้า`);
    if (n.length > 200) return bad(`${no}: ชื่อสินค้ายาวเกินไป`);
    if (!Number.isFinite(price) || price < 0 || price > MAX_PRICE) return bad(`${no}: ราคาไม่ถูกต้อง`);
    if (!Number.isInteger(qty) || qty < 1 || qty > 100_000) return bad(`${no}: จำนวนต้องเป็นจำนวนเต็ม 1–100,000`);
    const productId = typeof it.productId === "string" && /^[\w-]{1,64}$/.test(it.productId) ? it.productId : null;
    items.push({ productId, name: n, price: Math.round(price * 100) / 100, qty });
  }
  // productId ที่ไม่มีอยู่จริง → ไม่ผูก (เก็บชื่อ/ราคาไว้แล้ว)
  const ids = [...new Set(items.flatMap((i) => (i.productId ? [i.productId] : [])))];
  const found = new Set(ids.length ? (await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((p) => p.id) : []);
  for (const i of items) if (i.productId && !found.has(i.productId)) i.productId = null;

  const created = await prisma.$transaction(async (tx) => {
    // ลูกค้าเดิม (ชื่อ + เบอร์ตรงกัน) ใช้ซ้ำ ไม่งั้นสร้างใหม่
    const customer =
      (await tx.customer.findFirst({ where: { name, phone }, select: { id: true } })) ??
      (await tx.customer.create({ data: { name, phone, address }, select: { id: true } }));
    return tx.order.create({
      data: {
        customerId: customer.id,
        customerName: name,
        customerPhone: phone,
        shipAddress: address,
        paymentMethod,
        shippingFee: Math.round(shippingFee * 100) / 100,
        items: { create: items },
        history: { create: { status: "pending", changedById: auth.admin.id } },
      },
      include: orderInclude,
    });
  });
  await audit("order.create", {
    actor: actorOf(auth.admin),
    target: String(created.id),
    detail: { customer: name, items: items.length, total: items.reduce((a, i) => a + i.price * i.qty, 0) + shippingFee },
  });
  return NextResponse.json(toOrder(created), { status: 201 });
}
