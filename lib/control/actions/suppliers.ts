"use server";
import { controlUser, deniedMessage } from "@/lib/control/session";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/control/db";
import { audit } from "@/lib/audit";
import { s, fail, ok, prismaError } from "./util";

// ผู้จำหน่าย / ผู้รับเงิน (cc_suppliers) — ตัวเลือกในเอกสารซื้อ ค่าใช้จ่าย และ Supplier ของสินค้า
// เอกสารเก็บชื่อไว้ที่ partyName ตอนบันทึก → แก้ชื่อที่นี่ไม่เปลี่ยนชื่อบนเอกสารเก่า

const isId = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,64}$/.test(v);

function revalidateAll() {
  revalidatePath("/control-company/suppliers");
  revalidatePath("/control-company/inventory");
  revalidatePath("/control-company/docs", "layout");
}

export async function saveSupplier(fd: FormData) {
  const id = s(fd, "id");
  const level = id ? "edit" : "create";
  const me = await controlUser(level);
  if (!me) return fail(deniedMessage(level));
  if (id && !isId(id)) return fail("ไม่พบผู้จำหน่ายนี้");
  const name = s(fd, "name");
  if (!name) return fail("กรุณากรอกชื่อผู้จำหน่าย / ผู้รับเงิน");
  if (name.length > 200) return fail("ชื่อยาวเกิน 200 ตัวอักษร");
  const taxId = s(fd, "taxId")?.replace(/[\s-]/g, "") ?? null;
  if (taxId && !/^\d{13}$/.test(taxId)) return fail("เลขผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก");
  const email = s(fd, "email");
  if (email && (email.length > 200 || !/^\S+@\S+\.\S+$/.test(email))) return fail("รูปแบบอีเมลไม่ถูกต้อง");
  const phone = s(fd, "phone");
  if (phone && phone.length > 50) return fail("เบอร์โทรยาวเกิน 50 ตัวอักษร");
  const address = s(fd, "address")?.replace(/\r\n?/g, "\n") ?? null;
  if (address && address.length > 1000) return fail("ที่อยู่ยาวเกิน 1,000 ตัวอักษร");
  const code = (s(fd, "code") ?? (await computeNextSupplierCode())).toUpperCase();
  if (code.length > 30) return fail("รหัสผู้จำหน่ายยาวเกิน 30 ตัวอักษร");

  const data = { code, name, taxId, phone, email, address };
  try {
    const saved = id ? await prisma.supplier.update({ where: { id }, data }) : await prisma.supplier.create({ data });
    await audit(id ? "control.supplier.update" : "control.supplier.create", { actor: { id: me.id, email: me.email }, target: saved.id, detail: { code, name } });
  } catch (e) {
    return prismaError(e, `รหัสผู้จำหน่าย ${code} มีอยู่แล้ว`);
  }
  revalidateAll();
  return ok(id ? undefined : `เพิ่มผู้จำหน่าย ${code} แล้ว`);
}

/** รหัสผู้จำหน่ายถัดไป (ค่าเริ่มต้นในฟอร์มเพิ่ม) — ต้องมีสิทธิ์ "เพิ่ม" */
export async function nextSupplierCode() {
  if (!(await controlUser("create"))) return "";
  return computeNextSupplierCode();
}

async function computeNextSupplierCode() {
  const all = await prisma.supplier.findMany({ select: { code: true } });
  const max = all.reduce((m, c) => Math.max(m, Number(c.code.replace(/\D/g, "")) || 0), 0);
  return `S${String(max + 1).padStart(3, "0")}`;
}

export async function deleteSupplier(id: string) {
  const me = await controlUser("delete");
  if (!me) return fail(deniedMessage("delete"));
  if (!isId(id)) return fail("ไม่พบผู้จำหน่ายนี้");
  const [docs, products] = await Promise.all([
    prisma.document.count({ where: { supplierId: id } }),
    prisma.product.count({ where: { supplierId: id } }),
  ]);
  if (docs + products > 0) return fail(`ลบไม่ได้ ผู้จำหน่ายนี้มีเอกสาร ${docs} · สินค้า ${products} รายการผูกอยู่ — แก้ไขข้อมูลแทนได้`);
  try {
    const x = await prisma.supplier.delete({ where: { id } });
    await audit("control.supplier.delete", { actor: { id: me.id, email: me.email }, target: id, detail: { code: x.code, name: x.name } });
  } catch (e) {
    return prismaError(e);
  }
  revalidateAll();
  return ok();
}
