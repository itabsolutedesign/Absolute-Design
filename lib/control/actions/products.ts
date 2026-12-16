"use server";
import { controlUser, deniedMessage } from "@/lib/control/session";
import { getAdmin } from "@/lib/admin-auth";
import { MAX_AMOUNT } from "@/lib/control/validate";
import { revalidatePath, revalidateTag } from "next/cache";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/control/db";
import { s, n, fail, ok, prismaError } from "./util";
import { ensureWebForCc, syncWebStock } from "@/lib/stock-link";
import { prisma as base } from "@/lib/prisma";
import { PRODUCTS_TAG } from "@/lib/site/products";
import { isJpeg, isPng, isWebp } from "@/lib/control/file-types";

const IMAGE_CHECK: Record<string, (b: Uint8Array) => boolean> = { "image/png": isPng, "image/jpeg": isJpeg, "image/webp": isWebp };
import { productImageUrl } from "@/lib/control/product-images";
import { MAX_GALLERY } from "@/lib/products";

/** รูปสินค้าได้สูงสุดกี่รูป (รูปหลัก 1 + แกลเลอรีบนเว็บ) */
const MAX_IMAGES = Math.min(8, MAX_GALLERY + 1);
/** ขนาด data URL ต่อรูป (เบราว์เซอร์ย่อให้ไม่เกิน ~600KB) */
const MAX_IMAGE_CHARS = 700_000;

const isId = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,64}$/.test(v);

export async function saveProduct(fd: FormData) {
  const id = s(fd, "id");
  const level = id ? "edit" : "create";
  if (!(await controlUser(level))) return fail(deniedMessage(level));
  if (id && !isId(id)) return fail("ไม่พบสินค้านี้");
  const partNo = s(fd, "partNo");
  const description = s(fd, "description");
  if (!partNo) return fail("กรุณากรอก Part No.");
  if (!description) return fail("กรุณากรอกรายละเอียดสินค้า");
  const stockQty = n(fd, "stockQty"), reservedQty = n(fd, "reservedQty"), refCost = n(fd, "refCost"), lastQuotedPrice = n(fd, "lastQuotedPrice");
  if ([stockQty, reservedQty, refCost, lastQuotedPrice].some(Number.isNaN)) return fail("ช่องจำนวนและราคาต้องเป็นตัวเลข");
  if ([stockQty, reservedQty, refCost, lastQuotedPrice].some((x) => x != null && !Number.isFinite(x))) return fail("ช่องจำนวนและราคาต้องเป็นตัวเลข");
  if ((stockQty ?? 0) < 0 || (reservedQty ?? 0) < 0) return fail("จำนวนต้องไม่ติดลบ");
  if ((stockQty ?? 0) > 1_000_000_000 || (reservedQty ?? 0) > 1_000_000_000) return fail("จำนวนสูงเกินไป");
  if ((refCost ?? 0) < 0 || (lastQuotedPrice ?? 0) < 0) return fail("ราคาต้องไม่ติดลบ");
  if ((refCost ?? 0) > MAX_AMOUNT || (lastQuotedPrice ?? 0) > MAX_AMOUNT) return fail(`ราคาต้องไม่เกิน ${MAX_AMOUNT.toLocaleString()}`);
  if (stockQty != null && (reservedQty ?? 0) > stockQty) return fail("จำนวนจองต้องไม่เกินคงเหลือ");
  // รูปสินค้า (หลายรูป ตามลำดับ รูปแรก = รูปหลัก): data URL = อัปโหลดใหม่ · URL เดิมของสินค้านี้ = คงรูปเดิม · รูปที่ไม่ส่งมา = ลบ
  const before = id ? await prisma.product.findUnique({ where: { id }, select: { imageIds: true } }) : null;
  if (id && !before) return fail("ไม่พบสินค้านี้แล้ว อาจถูกลบไปก่อนหน้า");
  const oldIds = before?.imageIds ?? [];
  const imagesIn = fd.getAll("image").filter((v): v is string => typeof v === "string" && v.trim() !== "");
  if (imagesIn.length > MAX_IMAGES) return fail(`รูปสินค้าได้ไม่เกิน ${MAX_IMAGES} รูป`);
  type ImgIn = { keep: string } | { mime: string; buf: Buffer };
  const images: ImgIn[] = [];
  for (const v of imagesIn) {
    const kept = id ? oldIds.find((m) => v === productImageUrl(id, m)) : undefined;
    if (kept) { if (!images.some((x) => "keep" in x && x.keep === kept)) images.push({ keep: kept }); continue; }
    if (v.length > MAX_IMAGE_CHARS) return fail("รูปสินค้าบางรูปใหญ่เกินไป");
    const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(v);
    if (!m) return fail("รูปแบบรูปสินค้าไม่ถูกต้อง — อัปโหลดไฟล์รูป PNG, JPG หรือ WebP");
    const buf = Buffer.from(m[2], "base64");
    if (!buf.length || !IMAGE_CHECK[m[1]](new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength))) return fail("ไฟล์รูปสินค้าไม่ใช่รูป PNG, JPG หรือ WebP ที่ถูกต้อง");
    images.push({ mime: m[1], buf });
  }
  const data = {
    partNo, description, stockQty: stockQty == null ? null : Math.round(stockQty), stockNote: s(fd, "stockNote"),
    reservedQty: Math.round(reservedQty ?? 0), condition: s(fd, "condition"), refCost, refCostNote: s(fd, "refCostNote"),
    lastQuotedPrice, supplierId: s(fd, "supplierId"), publishable: s(fd, "publishable") === "yes",
  };
  try {
    const saved = id ? await prisma.product.update({ where: { id }, data }) : await prisma.product.create({ data });
    const imageIds: string[] = [];
    for (const [i, img] of images.entries()) {
      if ("keep" in img) { imageIds.push(img.keep); continue; }
      const ext = img.mime === "image/png" ? "png" : img.mime === "image/webp" ? "webp" : "jpg";
      const media = await base.media.create({
        data: { mime: img.mime, size: img.buf.length, name: `product-${saved.partNo}-${i + 1}.${ext}`.slice(0, 200), data: new Uint8Array(img.buf), isPublic: saved.publishable },
        select: { id: true },
      });
      imageIds.push(media.id);
    }
    const removedIds = oldIds.filter((m) => !imageIds.includes(m));
    const imagesChanged = imageIds.join() !== oldIds.join();
    if (imagesChanged) await prisma.product.update({ where: { id: saved.id }, data: { imageIds } });
    if (removedIds.length) await base.media.deleteMany({ where: { id: { in: removedIds } } });
    // รูปบนเว็บ (/media/<id>) เปิดได้เฉพาะสินค้าที่เผยแพร่ได้
    if (imageIds.length) await base.media.updateMany({ where: { id: { in: imageIds }, isPublic: !saved.publishable }, data: { isPublic: saved.publishable } });
    // ข้อมูลชุดเดียวกัน: เผยแพร่ได้ → มีสินค้าบนเว็บ (สร้างให้ถ้ายังไม่มี เฉพาะข้อมูลที่เปิดเผยได้)
    if (saved.publishable) {
      // เปิดขายบนเว็บทันทีได้เฉพาะผู้มีสิทธิ์ "สินค้า › เพิ่ม" ของหลังบ้าน (ไม่งั้นสร้างแบบปิดขายไว้ก่อน)
      await ensureWebForCc(saved.id, await getAdmin());
    }
    await syncWebStock(saved.id, saved.publishable); // สต็อกบนเว็บ = พร้อมขาย / ปิดขายถ้าเผยแพร่ไม่ได้
    if (imagesChanged || (imageIds.length && saved.publishable)) await syncWebImages(saved.id, oldIds, imageIds, saved.publishable);
  } catch (e) {
    return prismaError(e, `Part No. ${partNo} มีอยู่แล้ว`);
  }
  revalidatePath("/control-company/inventory");
  return ok();
}

export async function deleteProduct(id: string) {
  const me = await controlUser("delete");
  if (!me) return fail(deniedMessage("delete"));
  if (!isId(id)) return fail("ไม่พบสินค้านี้");
  const web = await prisma.product.findUnique({ where: { id }, select: { webProduct: { select: { name: true } } } });
  if (web?.webProduct) return fail(`ลบไม่ได้ Part No. นี้เป็นสินค้าบนเว็บ "${web.webProduct.name}" — ลบที่หลังบ้าน › สินค้า ก่อน หรือตั้งเป็นเผยแพร่ไม่ได้`);
  const used = await prisma.quotationItem.count({ where: { productId: id } }) + await prisma.documentItem.count({ where: { productId: id } });
  if (used) return fail(`ลบไม่ได้ สินค้านี้ถูกใช้ในเอกสาร ${used} รายการ`);
  try {
    const p = await prisma.product.delete({ where: { id }, select: { partNo: true, imageIds: true } });
    if (p.imageIds.length) await base.media.deleteMany({ where: { id: { in: p.imageIds } } });
    await audit("control.product.delete", { actor: { id: me.id, email: me.email }, target: id, detail: { partNo: p.partNo } });
  } catch (e) { return prismaError(e); }
  revalidatePath("/control-company/inventory");
  return ok();
}

/** รูปสินค้าบนเว็บ (products.imageUrl + gallery) ที่ผูกกับ Part No. นี้
 *  ใช้รูปจากที่นี่เฉพาะช่องที่ว่าง หรือยังเป็นรูปจากที่นี่อยู่ — ไม่ทับรูปที่ตั้งเองในหลังบ้าน › สินค้า
 *  เผยแพร่ไม่ได้ → เอาเฉพาะรูปที่ถูกลบออก (ลิงก์เสีย) */
async function syncWebImages(ccProductId: string, oldIds: string[], newIds: string[], publishable: boolean) {
  const web = await base.product.findUnique({ where: { ccProductId }, select: { id: true, imageUrl: true, gallery: true } });
  if (!web) return;
  const url = (m: string) => `/media/${m}`;
  const ours = new Set([...oldIds, ...newIds].map(url));
  const live = new Set(newIds.map(url));
  const gallery = Array.isArray(web.gallery) ? web.gallery.filter((g): g is string => typeof g === "string") : [];
  let imageUrl = web.imageUrl, nextGallery = gallery;
  if (publishable) {
    if (!imageUrl || ours.has(imageUrl)) imageUrl = newIds[0] ? url(newIds[0]) : "";
    if (gallery.every((g) => ours.has(g))) nextGallery = newIds.slice(1).map(url).slice(0, MAX_GALLERY);
  } else {
    if (ours.has(imageUrl) && !live.has(imageUrl)) imageUrl = "";
    nextGallery = gallery.filter((g) => !ours.has(g) || live.has(g));
  }
  if (imageUrl === web.imageUrl && nextGallery.join() === gallery.join()) return;
  await base.product.update({ where: { id: web.id }, data: { imageUrl, gallery: nextGallery } });
  revalidateTag(PRODUCTS_TAG, { expire: 0 });
}
