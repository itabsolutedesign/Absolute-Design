import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type OrderStatus, type PaymentMethod } from "../generated/prisma/client";
import { ROLES, type RoleKey } from "../lib/permissions";
import { slugify } from "../lib/slug";
import { pgConnectionString } from "../lib/db-url";

// ข้อมูลเริ่มต้นและข้อมูลตัวอย่าง รันซ้ำได้ (ไม่สร้างซ้ำ ไม่ทับข้อมูลที่แก้ไขแล้ว)
// npx prisma db seed
//
// 2 โหมด:
// - production (NODE_ENV=production หรือ SEED_MODE=production — first_deploy.sh ใช้โหมดนี้)
//     สร้างเฉพาะบัญชีเจ้าของระบบ (ADMIN_EMAIL / ADMIN_PASSWORD) เมื่อยังไม่มี owner เลย + ข้อมูลบริษัท
//     ไม่แตะบัญชีที่มีอยู่แล้ว (ไม่เปลี่ยน role / รหัสผ่าน) และไม่ใส่ข้อมูลตัวอย่างใด ๆ
// - demo (ค่าเริ่มต้นตอนพัฒนา: npm run db:seed) — ผู้ใช้ / สินค้า / คำสั่งซื้อตัวอย่าง
const PRODUCTION = process.env.NODE_ENV === "production" || process.env.SEED_MODE === "production";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: pgConnectionString(process.env.DATABASE_URL) }),
});

// ใส่คำแปลภาษาอังกฤษให้แถวที่มีอยู่แล้วแต่ยังไม่ได้แปล (ไม่ทับคำแปลที่แก้ไว้)
type EnFields = { nameEn: string; descriptionEn: string };
type EnModel = {
  update: (args: { where: { id: string }; data: Partial<EnFields> }) => Promise<unknown>;
};
async function fillEn(model: EnModel, row: { id: string } & EnFields, en: EnFields) {
  const data: Partial<EnFields> = {};
  if (!row.nameEn && en.nameEn) data.nameEn = en.nameEn;
  if (!row.descriptionEn && en.descriptionEn) data.descriptionEn = en.descriptionEn;
  if (Object.keys(data).length) await model.update({ where: { id: row.id }, data });
}

function adminPassword() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error("กรุณาตั้งค่า ADMIN_PASSWORD ใน .env ก่อนรัน seed");
  if (password.length < 8) throw new Error("ADMIN_PASSWORD ต้องมีอย่างน้อย 8 ตัวอักษร");
  return password;
}

/**
 * เจ้าของระบบคนแรก (เข้าสู่ระบบด้วย ADMIN_EMAIL / ADMIN_PASSWORD)
 * - สร้างเฉพาะเมื่อยังไม่มีบัญชีนี้ · ไม่เปลี่ยน role / รหัสผ่านของบัญชีที่มีอยู่ (กันคืนสิทธิ์ให้บัญชีที่ถูกลดสิทธิ์)
 * - production: สร้างเฉพาะเมื่อยังไม่มี owner คนใดเลย
 * - บัญชีที่เป็น owner อยู่แล้ว: เติมสิทธิ์ของเมนูใหม่ให้ (permissions ของ owner)
 */
async function seedOwner() {
  const email = (process.env.ADMIN_EMAIL ?? "admin@example.com").toLowerCase();
  if (PRODUCTION && (await prisma.adminUser.count({ where: { role: "owner" } })) > 0) {
    console.log("มีบัญชีเจ้าของระบบแล้ว — ไม่สร้าง/ไม่แก้บัญชี");
    return;
  }
  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) {
    if (existing.role === "owner")
      await prisma.adminUser.update({ where: { id: existing.id }, data: { permissions: ROLES.owner.permissions } });
    else console.warn(`บัญชี ${email} มีอยู่แล้ว (role: ${existing.role}) — seed ไม่เปลี่ยนเป็น owner และไม่เปลี่ยนรหัสผ่าน`);
    return;
  }
  await prisma.adminUser.create({
    data: {
      name: "เจ้าของระบบ",
      email,
      passwordHash: await bcrypt.hash(adminPassword(), 12),
      role: "owner",
      permissions: ROLES.owner.permissions,
    },
  });
  console.log(`สร้างบัญชีเจ้าของระบบ ${email}`);
}

/** ผู้ใช้ตัวอย่าง (demo เท่านั้น) */
async function seedDemoUsers() {
  // ผู้ใช้ตัวอย่าง (ยังไม่มีรหัสผ่าน ตั้งได้ที่หน้าผู้ใช้งาน)
  const samples: [string, string, RoleKey, "active" | "suspended"][] = [
    ["กนกวรรณ ศรีสวัสดิ์", "kanokwan@example.com", "manager", "active"],
    ["ธีรพงษ์ ใจเย็น", "teerapong@example.com", "staff", "active"],
    ["พิมพ์ลดา รักษ์ดี", "pimlada@example.com", "viewer", "active"],
    ["สุรเชษฐ์ มั่นคง", "surachet@example.com", "staff", "suspended"],
  ];
  for (const [name, mail, role, status] of samples)
    await prisma.adminUser.upsert({
      where: { email: mail },
      update: {},
      create: { name, email: mail, role, status, permissions: ROLES[role].permissions },
    });
}

async function seedCompany() {
  // แถวตั้งค่าบริษัท (มีแถวเดียว) ข้อมูลจริงของบริษัทตามโปรไฟล์
  const info = {
    nameTh: "บริษัท แอ็บโซลูท ดีไซน์ แอนด์ เซอร์วิส จำกัด",
    nameEn: "Absolute Design and Service Co., Ltd.",
    taxId: "0135564011421",
    phone: "+66 84 359 7900",
    email: "Bannawat@absolutedesign.co.th",
    website: "https://absolutedesign.co.th",
    lineId: "hWfAS5Wvfb",
    address: "39/710 หมู่ 1 ตำบลรังสิต อำเภอธัญบุรี จังหวัดปทุมธานี 12110",
    addressEn: "39/710 Moo 1, Rangsit, Thanyaburi, Pathum Thani 12110, Thailand",
    province: "ปทุมธานี",
    postalCode: "12110",
    hoursNote: "งานนอกเวลาหรือบริการหน้างาน กรุณานัดหมายล่วงหน้า",
    hoursNoteEn: "Please arrange an appointment in advance for out-of-hours or on-site service.",
  };
  const hours = Array.from({ length: 7 }, () => ({ open: true, from: "08:30", to: "17:30" }));
  const row = await prisma.companySetting.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, ...info, hours },
  });
  // เติมเฉพาะช่องที่ยังว่าง (ไม่ทับข้อมูลที่แก้ในหลังบ้านแล้ว)
  const fill = Object.fromEntries(
    Object.entries(info).filter(([k]) => !String(row[k as keyof typeof row] ?? "").trim())
  );
  // ชื่อตัวอย่างจาก seed รุ่นก่อน ให้เปลี่ยนเป็นชื่อจริง
  if (row.nameTh === "บริษัท แอบโซลูท ดีไซน์ จำกัด") fill.nameTh = info.nameTh;
  if (row.nameEn === "Absolute Design Co., Ltd.") fill.nameEn = info.nameEn;
  if (Object.keys(fill).length) await prisma.companySetting.update({ where: { id: 1 }, data: fill });
}

async function seedProducts() {
  const cats = [
    ["โต๊ะ", "โต๊ะทำงานและโต๊ะอเนกประสงค์", "Desks", "Work desks and multipurpose tables"],
    ["เก้าอี้", "เก้าอี้ทำงานและเก้าอี้พักผ่อน", "Chairs", "Office and lounge chairs"],
    ["อุปกรณ์เสริม", "โคมไฟ ขาตั้ง และของจัดโต๊ะ", "Accessories", "Lamps, stands and desk organizers"],
  ] as const;
  const catId: Record<string, string> = {};
  for (const [name, description, nameEn, descriptionEn] of cats) {
    const c = await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name, slug: slugify(nameEn || name), description, nameEn, descriptionEn },
    });
    await fillEn(prisma.category, c, { nameEn, descriptionEn });
    catId[name] = c.id;
  }

  const products = [
    { sku: "DESK-120", name: "โต๊ะทำงานไม้โอ๊ค 120 ซม.", nameEn: "Oak Work Desk 120 cm", price: 2490, stock: 18, cat: "โต๊ะ", description: "ท็อปไม้โอ๊คแท้ ขาเหล็กพ่นสีดำ รับน้ำหนัก 80 กก.", descriptionEn: "Solid oak top, black powder-coated steel legs, 80 kg load capacity." },
    { sku: "DESK-STAND", name: "โต๊ะปรับระดับไฟฟ้า", nameEn: "Electric Standing Desk", price: 12900, stock: 3, cat: "โต๊ะ" },
    { sku: "CHAIR-ERGO", name: "เก้าอี้ทำงาน Ergo", nameEn: "Ergo Office Chair", price: 4990, stock: 7, cat: "เก้าอี้", lowStockAt: 8 },
    { sku: "CHAIR-MESH", name: "เก้าอี้ตาข่ายพนักพิงสูง", nameEn: "High-back Mesh Chair", price: 3290, stock: 0, cat: "เก้าอี้" },
    { sku: "LAMP-LED", name: "โคมไฟตั้งโต๊ะ LED", nameEn: "LED Desk Lamp", price: 890, stock: 42, cat: "อุปกรณ์เสริม" },
    { sku: "STAND-ALU", name: "ที่วางโน้ตบุ๊กอลูมิเนียม", nameEn: "Aluminium Laptop Stand", price: 1290, stock: 25, cat: "อุปกรณ์เสริม" },
    { sku: "MAT-FELT", name: "แผ่นรองโต๊ะสักหลาด", nameEn: "Felt Desk Mat", price: 450, stock: 4, cat: "อุปกรณ์เสริม" },
    { sku: "FOOT-REST", name: "ที่พักเท้าปรับระดับ", nameEn: "Adjustable Footrest", price: 610, stock: 15, cat: "อุปกรณ์เสริม" },
    // ยังไม่แปล: หน้าเว็บภาษาอังกฤษจะแสดงชื่อภาษาไทย
    { sku: "SHELF-4", name: "ชั้นวางของเหล็ก 4 ชั้น", price: 1590, stock: 9, cat: null },
    { sku: "CABLE-TRAY", name: "รางเก็บสายไฟใต้โต๊ะ", nameEn: "Under-desk Cable Tray", price: 390, stock: 60, cat: null, isActive: false },
  ];
  for (const { cat, ...p } of products) {
    const row = await prisma.product.upsert({
      where: { sku: p.sku },
      update: {},
      create: { ...p, slug: slugify(p.nameEn || p.name), categoryId: cat ? catId[cat] : null },
    });
    await fillEn(prisma.product, row, { nameEn: p.nameEn ?? "", descriptionEn: p.descriptionEn ?? "" });
  }
}

// สินค้าตัวอย่างจากต้นแบบหน้าเว็บ /products (แก้/เพิ่มได้ที่หลังบ้าน > สินค้า)
async function seedWebsiteProducts() {
  const cats = [
    ["อะไหล่ไฟฟ้า/อิเล็กทรอนิกส์", "Electrical & Electronic Parts"],
    ["ชิ้นส่วนทางกล/อุปกรณ์เสริม", "Mechanical Components / Accessories"],
  ] as const;
  const catId: Record<string, string> = {};
  for (const [name, nameEn] of cats) {
    const c = await prisma.category.upsert({ where: { name }, update: {}, create: { name, slug: slugify(nameEn), nameEn } });
    catId[name] = c.id;
  }
  await prisma.product.upsert({
    where: { sku: "6SL3130-7TE21-6AA3" },
    update: {},
    create: {
      sku: "6SL3130-7TE21-6AA3",
      slug: "siemens-sinamics-s120-active-line-module",
      name: "Siemens SINAMICS S120 Active Line Module",
      nameEn: "Siemens SINAMICS S120 Active Line Module",
      description: "สินค้า Refurbished รับประกัน 6 เดือนโดย Absolute Design สอบถามปีผลิต ผลทดสอบ และเงื่อนไขการรับประกันเพิ่มเติมได้",
      descriptionEn:
        "Refurbished, with a 6-month Absolute Design warranty. Manufacturing year, test results and warranty terms are available on request.",
      price: 55000,
      stock: 1,
      lowStockAt: 0,
      imageUrl: "/site/img/products-a0f9017ce2.webp",
      categoryId: catId["อะไหล่ไฟฟ้า/อิเล็กทรอนิกส์"],
      brand: "Siemens",
      condition: "used",
      conditionDetail: "Refurbished",
      conditionDetailEn: "Refurbished",
      availability: "enquire",
      showPrice: true,
      priceNote: "ยังไม่รวม VAT และค่าจัดส่ง",
      priceNoteEn: "Excludes VAT and shipping",
      warrantyMonths: 6,
      warrantyProvider: "Absolute Design",
      gallery: ["6a9511e6d8", "dd6aab24f8", "bf182da636"].map((h) => `/site/img/products-${h}.webp`),
    },
  });
}

async function seedServices() {
  const groups = [
    ["ติดตั้งและประกอบ", "ประกอบเฟอร์นิเจอร์และติดตั้งถึงที่", "Installation & Assembly", "On-site furniture assembly and installation"],
    ["จัดส่ง", "บริการขนส่งและยกขึ้นอาคาร", "Delivery", "Delivery and carry-up service"],
    ["ซ่อมและดูแล", "ซ่อมแซม ทำความสะอาด และตรวจเช็กประจำปี", "Repair & Care", "Repairs, cleaning and annual check-ups"],
  ] as const;
  const gid: Record<string, string> = {};
  for (const [name, description, nameEn, descriptionEn] of groups) {
    const g = await prisma.serviceGroup.upsert({
      where: { name },
      update: {},
      create: { name, slug: slugify(nameEn || name), description, nameEn, descriptionEn },
    });
    await fillEn(prisma.serviceGroup, g, { nameEn, descriptionEn });
    gid[name] = g.id;
  }

  const services = [
    { code: "SV-ASM-DESK", name: "ประกอบโต๊ะทำงาน", nameEn: "Desk Assembly", price: 490, durationMin: 60, g: "ติดตั้งและประกอบ", description: "ช่างประกอบถึงบ้าน รวมเก็บกล่องและขยะบรรจุภัณฑ์", descriptionEn: "In-home assembly, including removal of boxes and packaging." },
    { code: "SV-ASM-CHAIR", name: "ประกอบเก้าอี้", nameEn: "Chair Assembly", price: 190, durationMin: 30, g: "ติดตั้งและประกอบ" },
    { code: "SV-WALL", name: "ติดตั้งชั้นวางติดผนัง", nameEn: "Wall Shelf Installation", price: 690, durationMin: 90, g: "ติดตั้งและประกอบ" },
    { code: "SV-DLV-BKK", name: "จัดส่งกรุงเทพฯ และปริมณฑล", nameEn: "Delivery in Bangkok & Vicinity", price: 350, durationMin: 0, g: "จัดส่ง" },
    { code: "SV-DLV-UP", name: "ยกขึ้นชั้นสูง (ไม่มีลิฟต์)", nameEn: "Carry-up (no elevator)", price: 150, durationMin: 0, g: "จัดส่ง", description: "คิดต่อชั้น ตั้งแต่ชั้น 2 ขึ้นไป", descriptionEn: "Per floor, from the 2nd floor up." },
    { code: "SV-FIX", name: "ซ่อมเก้าอี้ทำงาน", nameEn: "Office Chair Repair", price: 590, durationMin: 120, g: "ซ่อมและดูแล" },
    { code: "SV-CLEAN", name: "ทำความสะอาดเบาะผ้า", nameEn: "Fabric Upholstery Cleaning", price: 890, durationMin: 180, g: "ซ่อมและดูแล", isActive: false },
  ];
  for (const { g, ...s } of services) {
    const row = await prisma.service.upsert({ where: { code: s.code }, update: {}, create: { ...s, slug: slugify(s.nameEn || s.name), groupId: gid[g] } });
    await fillEn(prisma.service, row, { nameEn: s.nameEn, descriptionEn: s.descriptionEn ?? "" });
  }
}

async function seedContents() {
  const cats = [
    ["ข่าวสารและโปรโมชัน", "ประกาศ โปรโมชัน และกิจกรรมของร้าน", "News & Promotions", "Announcements, promotions and events"],
    ["บทความ", "เคล็ดลับจัดโต๊ะทำงานและการดูแลเฟอร์นิเจอร์", "Articles", "Workspace tips and furniture care"],
    ["คำถามที่พบบ่อย", "ตอบคำถามเรื่องการสั่งซื้อ จัดส่ง และรับประกัน", "FAQ", "Ordering, delivery and warranty questions"],
  ] as const;
  const cid: Record<string, string> = {};
  for (const [name, description, nameEn, descriptionEn] of cats) {
    const c = await prisma.contentCategory.upsert({
      where: { name },
      update: {},
      create: { name, slug: slugify(nameEn || name), description, nameEn, descriptionEn },
    });
    await fillEn(prisma.contentCategory, c, { nameEn, descriptionEn });
    cid[name] = c.id;
  }

  const contents = [
    {
      slug: "year-end-sale-2026",
      title: "ลดส่งท้ายปี สูงสุด 30% ทั้งร้าน",
      excerpt: "โต๊ะ เก้าอี้ และอุปกรณ์เสริมลดราคา ถึง 31 ธันวาคมนี้",
      body: "ฉลองส่งท้ายปีด้วยส่วนลดสูงสุด 30% สำหรับสินค้าทุกหมวด\n\nเงื่อนไข: เฉพาะคำสั่งซื้อออนไลน์ ตั้งแต่วันนี้ถึง 31 ธ.ค.",
      titleEn: "Year-end Sale: Up to 30% Off Storewide",
      excerptEn: "Desks, chairs and accessories on sale until 31 December.",
      bodyEn: "Celebrate the end of the year with up to 30% off every category.\n\nTerms: online orders only, from today until 31 Dec.",
      status: "published" as const,
      c: "ข่าวสารและโปรโมชัน",
    },
    {
      slug: "ergonomic-desk-setup",
      title: "จัดโต๊ะทำงานให้ถูกหลักสรีระใน 5 ขั้นตอน",
      excerpt: "ปรับความสูงเก้าอี้ จอ และคีย์บอร์ด ลดอาการปวดหลังและคอ",
      body: "1. ปรับเก้าอี้ให้เท้าวางราบกับพื้น\n2. จอภาพอยู่ระดับสายตา ห่างประมาณหนึ่งช่วงแขน\n3. ข้อศอกทำมุม 90 องศา\n4. พักสายตาทุก 20 นาที\n5. ลุกเดินทุกชั่วโมง",
      status: "published" as const,
      c: "บทความ",
    },
    {
      slug: "delivery-faq",
      title: "สั่งซื้อแล้วจัดส่งกี่วัน?",
      excerpt: "",
      body: "กรุงเทพฯ และปริมณฑล 1–2 วันทำการ ต่างจังหวัด 2–4 วันทำการ",
      status: "draft" as const,
      c: "คำถามที่พบบ่อย",
    },
  ];
  for (const { c, ...x } of contents) {
    const row = await prisma.content.upsert({
      where: { slug: x.slug },
      update: {},
      create: { ...x, categoryId: cid[c], publishedAt: x.status === "published" ? new Date() : null },
    });
    if ("titleEn" in x && !row.titleEn)
      await prisma.content.update({
        where: { id: row.id },
        data: { titleEn: x.titleEn, excerptEn: x.excerptEn, bodyEn: x.bodyEn },
      });
  }
}

async function seedOrders() {
  // สร้างคำสั่งซื้อตัวอย่างเฉพาะตอนที่ยังไม่มีคำสั่งซื้อเลย
  if ((await prisma.order.count()) > 0) return;

  type Row = [string, string, string, [string, number, number][], number, OrderStatus, PaymentMethod, number];
  const rows: Row[] = [
    ["สมชาย ใจดี", "081-234-5678", "12/4 ถ.สุขุมวิท แขวงคลองเตย กรุงเทพฯ 10110", [["โต๊ะทำงานไม้โอ๊ค 120 ซม.", 2490, 1]], 0, "pending", "bank_transfer", 10],
    ["บริษัท ภูผา จำกัด", "02-555-0142", "88 อาคารภูผาทาวเวอร์ ถ.พระราม 9 กรุงเทพฯ 10310", [["เก้าอี้ทำงาน Ergo", 4990, 3], ["โคมไฟตั้งโต๊ะ LED", 890, 3]], 0, "shipping", "bank_transfer", 42],
    ["วริศรา แก้วมณี", "089-765-4321", "55 หมู่ 3 ต.สุเทพ อ.เมือง เชียงใหม่ 50200", [["ที่วางโน้ตบุ๊กอลูมิเนียม", 1290, 1]], 60, "done", "promptpay", 65],
    ["ธนกฤต พงษ์ไทย", "086-111-2233", "9/9 ถ.มิตรภาพ ต.ในเมือง อ.เมือง ขอนแก่น 40000", [["เก้าอี้ทำงาน Ergo", 4990, 1], ["ที่พักเท้าปรับระดับ", 610, 1]], 0, "pending", "bank_transfer", 130],
    ["ปิยะนุช ศรีสุข", "082-909-1010", "101 ซ.ลาดพร้าว 71 กรุงเทพฯ 10230", [["โคมไฟตั้งโต๊ะ LED", 890, 1]], 50, "cancelled", "credit_card", 190],
    ["ศุภชัย ทองดี", "087-400-7788", "27 ถ.นิมมานเหมินท์ ต.สุเทพ เชียงใหม่ 50200", [["ชั้นวางของเหล็ก 4 ชั้น", 1590, 2]], 120, "paid", "credit_card", 260],
    ["อรทัย สายบุญ", "084-556-7001", "63 ถ.เพชรเกษม อ.หาดใหญ่ สงขลา 90110", [["โต๊ะทำงานไม้โอ๊ค 120 ซม.", 2490, 1], ["ที่วางโน้ตบุ๊กอลูมิเนียม", 1290, 1]], 90, "paid", "promptpay", 340],
    ["ร้านกาแฟต้นรัก", "038-777-210", "5 ถ.ชายหาด ต.แสนสุข ชลบุรี 20130", [["ชั้นวางของเหล็ก 4 ชั้น", 1590, 4]], 150, "shipping", "bank_transfer", 520],
    ["นภัสสร จันทร์เพ็ญ", "081-300-4455", "14 ซ.รามอินทรา 40 กรุงเทพฯ 10230", [["ที่พักเท้าปรับระดับ", 610, 2]], 50, "done", "promptpay", 780],
    ["กิตติพงษ์ วัฒนา", "085-212-9090", "71 ถ.ศรีนครินทร์ อ.เมือง สมุทรปราการ 10270", [["เก้าอี้ทำงาน Ergo", 4990, 1]], 100, "paid", "credit_card", 1010],
    ["มาลี ใจงาม", "089-090-3030", "22 หมู่ 5 ต.หนองหอย เชียงใหม่ 50000", [["โคมไฟตั้งโต๊ะ LED", 890, 2]], 60, "shipping", "cod", 1400],
    ["ชัยวัฒน์ รุ่งเรือง", "083-818-1212", "3 ถ.สีลม แขวงสุริยวงศ์ กรุงเทพฯ 10500", [["โต๊ะทำงานไม้โอ๊ค 120 ซม.", 2490, 2]], 0, "done", "bank_transfer", 2300],
    ["สุดารัตน์ บุญมา", "086-707-6060", "48 ถ.มหาจักรพรรดิ์ อ.เมือง นครราชสีมา 30000", [["ที่วางโน้ตบุ๊กอลูมิเนียม", 1290, 1]], 50, "done", "promptpay", 3100],
    ["อดิศักดิ์ เพชรรัตน์", "082-123-4567", "17 ถ.รัชดาภิเษก กรุงเทพฯ 10400", [["ชั้นวางของเหล็ก 4 ชั้น", 1590, 1]], 50, "done", "credit_card", 4200],
  ];
  const carriers = ["Kerry Express", "Flash Express", "ไปรษณีย์ไทย", "J&T Express"];
  const flow: OrderStatus[] = ["pending", "paid", "shipping", "done"];
  const productId = Object.fromEntries(
    (await prisma.product.findMany({ select: { id: true, name: true } })).map((p) => [p.name, p.id])
  );
  const now = Date.now();

  // เก่าสุดก่อน เพื่อให้เลขคำสั่งซื้อเรียงตามเวลา
  for (const [n, [name, phone, address, items, fee, status, payment, minAgo]] of [...rows].reverse().entries()) {
    const created = new Date(now - minAgo * 60_000);
    const path = status === "cancelled" ? (["pending", "cancelled"] as OrderStatus[]) : flow.slice(0, flow.indexOf(status) + 1);
    const shipped = status === "shipping" || status === "done";
    const customer = await prisma.customer.create({ data: { name, phone, address, createdAt: created } });
    await prisma.order.create({
      data: {
        customerId: customer.id,
        customerName: name,
        customerPhone: phone,
        shipAddress: address,
        status,
        paymentMethod: payment,
        shippingFee: fee,
        carrier: shipped ? carriers[n % carriers.length] : null,
        trackingNo: shipped ? "TH" + String((n + 1) * 98765431).padStart(10, "0") : null,
        createdAt: created,
        items: { create: items.map(([iname, price, qty]) => ({ name: iname, price, qty, productId: productId[iname] ?? null })) },
        history: {
          create: path.map((s, i) => ({
            status: s,
            createdAt: new Date(created.getTime() + Math.round(((now - created.getTime()) * i) / path.length)),
          })),
        },
      },
    });
  }
}

// ผลงานตัวอย่างจากต้นแบบเว็บไซต์ (แก้/เพิ่มได้ที่หลังบ้าน > เว็บไซต์ > รายการผลงาน)
async function seedWorks() {
  const works = [
    {
      slug: "siemens-s5-to-s7-300-plc-upgrade",
      category: "upgrade" as const,
      title: "อัปเกรด PLC จาก Siemens S5 เป็น S7‑300\nสำหรับเครื่องอัดเศษโลหะ",
      titleEn: "Siemens S5 to S7-300 PLC Upgrade\nfor a Scrap Press Machine",
      description:
        "ปรับเปลี่ยนระบบควบคุมเครื่องอัดเศษโลหะจาก Siemens SIMATIC S5 เป็น Siemens SIMATIC S7‑300 โดยมีวัตถุประสงค์เพื่อเพิ่มเสถียรภาพของระบบ ให้บำรุงรักษาได้สะดวกขึ้น และช่วยแก้ปัญหาการจัดหาอะไหล่ทดแทนในระยะยาว",
      descriptionEn:
        "Upgrade of the scrap press control system from Siemens SIMATIC S5 to Siemens SIMATIC S7-300, with the aim of improving system reliability and maintainability and addressing replacement spare parts availability.",
      machine: "เครื่องอัดเศษโลหะ",
      machineEn: "Scrap press machine",
      coverUrl: "/site/img/portfolio-3b9403fb5f.jpg",
      beforeUrl: "/site/img/work-23ddc26ae9.svg",
      afterUrl: "/site/img/portfolio-3b9403fb5f.jpg",
      photos: [],
      sortOrder: 1,
    },
    {
      slug: "siemens-simodrive-lt-module-16kw-repair",
      category: "repair" as const,
      title: "ซ่อม Siemens SIMODRIVE L-T Module 16 kW",
      titleEn: "Siemens SIMODRIVE L-T Module 16 kW Repair",
      description: "ตรวจสอบและซ่อม Siemens SIMODRIVE L-T Module 16 kW\nทดสอบการทำงานด้วย Simulator เฉพาะทาง",
      descriptionEn: "Inspection and repair of a Siemens SIMODRIVE L-T Module 16 kW.\nFunctional testing with a dedicated simulator.",
      outcome: "ดำเนินงานแล้วเสร็จ",
      outcomeEn: "Work completed",
      coverUrl: "/site/img/portfolio-d010bf7c5a.jpg",
      photos: ["portfolio-d010bf7c5a.jpg", "work-b2d58bac91.jpg", "work-63f57fdaf2.jpg", "work-e49d80e3ad.jpg", "work-5603903755.jpg"].map(
        (f) => ({ src: `/site/img/${f}`, caption: "", captionEn: "" })
      ),
      sortOrder: 2,
    },
  ];
  for (const w of works) await prisma.work.upsert({ where: { slug: w.slug }, update: {}, create: w });
}

// สินค้าบนเว็บกับระบบควบคุมบริษัทเป็นข้อมูลชุดเดียวกัน (prisma/sql/unify-products.sql — รันซ้ำได้)
async function unifyProducts() {
  const { readFileSync } = await import("node:fs");
  const sql = readFileSync(`${process.cwd()}/prisma/sql/unify-products.sql`, "utf8");
  for (const stmt of sql.split(/;\s*\n/).map((x) => x.replace(/^\s*--.*$/gm, "").trim()).filter(Boolean))
    await prisma.$executeRawUnsafe(stmt);
}

async function main() {
  await seedOwner();
  await seedCompany();
  if (PRODUCTION) {
    console.log("seed (production) เสร็จแล้ว — ไม่ใส่ข้อมูลตัวอย่าง");
    return;
  }
  await seedDemoUsers();
  await seedProducts();
  await seedServices();
  await seedContents();
  await seedOrders();
  await seedWorks();
  await seedWebsiteProducts();
  await unifyProducts();
  console.log("seed เสร็จแล้ว");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
