// อัปเดตข้อความหน้าเว็บที่ "บันทึกไว้ในฐานข้อมูลแล้ว" ให้ตรงกับ Demo V148 (ชุดส่งต่อ 28 ธ.ค. 2026)
//
// ทำไมต้องมี: ค่าเริ่มต้นใน lib/cms/pages.ts ถูกแก้ตาม Demo แล้ว แต่หน้าเว็บที่เคยกด "บันทึก" ในหลังบ้าน
// จะใช้ค่าที่เก็บไว้ใน site_pages แทนค่าเริ่มต้น → ข้อความเก่ายังแสดงอยู่
//
// ปลอดภัย: เปลี่ยนเฉพาะช่องที่ "ยังเป็นข้อความเริ่มต้นเดิมทุกตัวอักษร" เท่านั้น
// ช่องที่เจ้าของเว็บแก้เองแล้วจะไม่ถูกแตะ (สคริปต์จะแจ้งรายการไว้ให้ตรวจเอง)
//
// วิธีใช้:  npm run db:apply:demo-v148-texts            → ดูอย่างเดียว (ไม่เขียนฐานข้อมูล)
//          npm run db:apply:demo-v148-texts -- --apply → เขียนจริง
// production: DATABASE_URL=<production> npx tsx scripts/apply-demo-v148-texts.mjs --apply
// หลังเขียนจริง: หน้าเว็บใช้แคช — กดบันทึกหน้านั้นในหลังบ้านอีกครั้ง หรือรอ deploy ครั้งถัดไป เพื่อล้างแคช

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

// สร้างจากการเทียบค่าเริ่มต้นเดิม (commit cd41683) กับค่าใหม่ — path = ตำแหน่งในข้อมูลที่เก็บไว้
const CHANGES = [
 {
  "page": "home",
  "path": [
   "seo",
   "title",
   "th"
  ],
  "old": "ผู้เชี่ยวชาญด้านเครื่องจักร CNC | Absolute Design and Service",
  "new": "ผู้เชี่ยวชาญด้านเครื่องจักร CNC Machine Tools | Absolute Design and Service"
 },
 {
  "page": "home",
  "path": [
   "seo",
   "title",
   "en"
  ],
  "old": "CNC Machine Specialists | Absolute Design and Service",
  "new": "CNC Machine Tool Specialists | Absolute Design and Service"
 },
 {
  "page": "home",
  "path": [
   "seo",
   "description",
   "th"
  ],
  "old": "ผู้เชี่ยวชาญด้านเครื่องจักรกลและเทคโนโลยีเมคคาทรอนิกส์ ให้บริการ Overhaul, อัปเกรดระบบ CNC, งานซ่อมอิเล็กทรอนิกส์และจัดหาอะไหล่เครื่องจักร",
  "new": "ผู้เชี่ยวชาญด้านเครื่องจักรกลและเทคโนโลยีเมคคาทรอนิกส์ ให้บริการ Overhaul, อัปเกรดระบบ CNC Machine Tools, งานซ่อมอิเล็กทรอนิกส์และจัดหาอะไหล่เครื่องจักร"
 },
 {
  "page": "home",
  "path": [
   "seo",
   "description",
   "en"
  ],
  "old": "CNC machinery and mechatronics technology experts. Providing CNC overhaul, upgrades, retrofitting, electronic repairs and spare parts.",
  "new": "CNC Machine Tools machinery and mechatronics technology experts. Providing CNC Machine Tools overhaul, upgrades, retrofitting, electronic repairs and spare parts."
 },
 {
  "page": "home",
  "path": [
   "hero",
   "accent",
   "th"
  ],
  "old": "CNC",
  "new": "CNC Machine Tools"
 },
 {
  "page": "home",
  "path": [
   "hero",
   "after",
   "en"
  ],
  "old": " Machine Specialists",
  "new": " Machine Tool Specialists"
 },
 {
  "page": "about",
  "path": [
   "seo",
   "title",
   "th"
  ],
  "old": "เกี่ยวกับเรา | Absolute Design and Service",
  "new": "เกี่ยวกับบริษัท | งานซ่อม Retrofit และบำรุงรักษา CNC Machine Tools"
 },
 {
  "page": "about",
  "path": [
   "seo",
   "title",
   "en"
  ],
  "old": "About Us | Absolute Design and Service",
  "new": "About Us | CNC Machine Tools Repair, Retrofit & Maintenance"
 },
 {
  "page": "about",
  "path": [
   "seo",
   "description",
   "th"
  ],
  "old": "บริษัท แอ็บโซลูท ดีไซน์ แอนด์ เซอร์วิส จำกัด ให้บริการด้านเครื่องจักร CNC และระบบเมคคาทรอนิกส์ ครบวงจร",
  "new": "ความสามารถด้านวิศวกรรม งานฟื้นฟูระบบเครื่องกล งานซ่อมอิเล็กทรอนิกส์ และระบบควบคุมไฟฟ้าสำหรับเครื่องจักร CNC Machine Tools"
 },
 {
  "page": "about",
  "path": [
   "company",
   "title",
   "th"
  ],
  "old": "ความเชี่ยวชาญที่ครอบคลุมทุกระบบของเครื่องจักร",
  "new": "ความเชี่ยวชาญด้านเครื่องจักร CNC Machine Tools"
 },
 {
  "page": "about",
  "path": [
   "company",
   "title",
   "en"
  ],
  "old": "Expertise Across Machine Systems",
  "new": "Expertise in CNC Machine Tools"
 },
 {
  "page": "about",
  "path": [
   "company",
   "paragraphs",
   "th"
  ],
  "old": "เราให้บริการด้านเครื่องจักร CNC และระบบเมคคาทรอนิกส์ ครอบคลุมงานเครื่องกล ไฟฟ้า อิเล็กทรอนิกส์ และระบบควบคุม ตั้งแต่การซ่อมบำรุงและฟื้นฟูเครื่องจักร ไปจนถึง Retrofit และการจัดหาอะไหล่\nเราประเมินสภาพเครื่องและความต้องการใช้งาน เพื่อวางแนวทางซ่อมและปรับปรุงระบบ พร้อมตรวจสอบและทดสอบตามขอบเขตงานก่อนส่งมอบ",
  "new": "เราให้บริการระบบเมคคาทรอนิกส์ ครอบคลุมงานเครื่องกล ไฟฟ้า อิเล็กทรอนิกส์ และระบบควบคุม | ตั้งแต่การซ่อมบำรุงและฟื้นฟูเครื่องจักร ไปจนถึง Retrofit และการจัดหาอะไหล่\nเราประเมินสภาพเครื่องและความต้องการใช้งาน เพื่อวางแนวทางซ่อมและปรับปรุงระบบ พร้อมตรวจสอบและทดสอบตามขอบเขตงานก่อนส่งมอบ"
 },
 {
  "page": "about",
  "path": [
   "company",
   "paragraphs",
   "en"
  ],
  "old": "We provide CNC machine and mechatronics services across mechanical, electrical, electronic and control systems, from maintenance and restoration to retrofits and parts sourcing.\nWe assess machine condition and operating requirements to plan repairs and system upgrades, with inspection and testing within the agreed scope before handover.",
  "new": "we provide mechatronics services across mechanical, electrical, electronic and control systems, | from maintenance and restoration to retrofits and parts sourcing.\nWe assess machine condition and operating requirements to plan repairs and system upgrades, with inspection and testing within the agreed scope before handover."
 },
 {
  "page": "about",
  "path": [
   "oneStop",
   "title",
   "th"
  ],
  "old": "ดูแลเครื่องจักร CNC ครบวงจร",
  "new": "ดูแลเครื่องจักร CNC Machine Tools ครบวงจร"
 },
 {
  "page": "services",
  "path": [
   "seo",
   "title",
   "th"
  ],
  "old": "บริการของเรา | Absolute Design and Service",
  "new": "ซ่อมบำรุง แก้ไขปัญหา และอัปเกรดเครื่องจักร CNC Machine Tools"
 },
 {
  "page": "services",
  "path": [
   "seo",
   "title",
   "en"
  ],
  "old": "Our Services | Absolute Design and Service",
  "new": "CNC Machine Tools Maintenance, Troubleshooting and Upgrades"
 },
 {
  "page": "services",
  "path": [
   "seo",
   "description",
   "th"
  ],
  "old": "ซ่อมบำรุง แก้ไขปัญหา และอัปเกรดเครื่องจักร CNC ครอบคลุมงาน Overhaul และ Retrofit ระบบเครื่องกล ระบบไฟฟ้า และระบบควบคุม",
  "new": "ครอบคลุมงาน Overhaul และ Retrofit ระบบเครื่องกล ระบบไฟฟ้า และระบบควบคุม พร้อมซ่อมอิเล็กทรอนิกส์และจัดหาอะไหล่"
 },
 {
  "page": "services",
  "path": [
   "hero",
   "headline",
   "th"
  ],
  "old": "ซ่อมบำรุง แก้ไขปัญหา และอัปเกรดเครื่องจักร *CNC*",
  "new": "ซ่อมบำรุง แก้ไขปัญหา และอัปเกรดเครื่องจักร *CNC Machine Tools*"
 },
 {
  "page": "services",
  "path": [
   "hero",
   "headline",
   "en"
  ],
  "old": "CNC Machine Maintenance, Troubleshooting and Upgrades",
  "new": "CNC Machine Tools Maintenance, Troubleshooting and Upgrades"
 },
 {
  "page": "services",
  "path": [
   "scope",
   "cards",
   2,
   "text",
   "th"
  ],
  "old": "ตรวจหาสาเหตุ แก้ไขและซ่อมแซมอุปกรณ์สำหรับเครื่องจักร CNC พร้อมทดสอบด้วย Simulator เฉพาะทางตามประเภทอุปกรณ์",
  "new": "ตรวจหาสาเหตุ แก้ไขและซ่อมแซมอุปกรณ์สำหรับเครื่องจักร CNC Machine Tools พร้อมทดสอบด้วย Simulator เฉพาะทางตามประเภทอุปกรณ์"
 },
 {
  "page": "services",
  "path": [
   "scope",
   "cards",
   2,
   "text",
   "en"
  ],
  "old": "Diagnose faults and repair CNC machine components, with dedicated simulator testing appropriate to the equipment.",
  "new": "Diagnose faults and repair CNC Machine Tools components, with dedicated simulator testing appropriate to the equipment."
 },
 {
  "page": "services",
  "path": [
   "scope",
   "cards",
   3,
   "photos",
   0,
   "src"
  ],
  "old": "/site/img/services-bc6ceb3e17.jpg",
  "new": "/site/img/services-spares-cleaned-v2.webp"
 },
 {
  "page": "products",
  "path": [
   "seo",
   "title",
   "th"
  ],
  "old": "จำหน่ายอะไหล่เครื่องจักร CNC มือสองและปรับสภาพ | บริษัท แอ็บโซลูท ดีไซน์ แอนด์ เซอร์วิส จำกัด",
  "new": "จำหน่ายอะไหล่เครื่องจักร CNC Machine Tools มือสองและปรับสภาพ | บริษัท แอ็บโซลูท ดีไซน์ แอนด์ เซอร์วิส จำกัด"
 },
 {
  "page": "products",
  "path": [
   "seo",
   "title",
   "en"
  ],
  "old": "CNC Machine Parts and Equipment | Absolute Design and Service",
  "new": "CNC Machine Tools Parts and Equipment | Absolute Design and Service"
 },
 {
  "page": "products",
  "path": [
   "seo",
   "description",
   "th"
  ],
  "old": "จำหน่ายอะไหล่เครื่องจักร CNC อุปกรณ์ไฟฟ้า–อิเล็กทรอนิกส์ และชิ้นส่วนเครื่องกล",
  "new": "จำหน่ายอะไหล่เครื่องจักร CNC Machine Tools อุปกรณ์ไฟฟ้า–อิเล็กทรอนิกส์ และชิ้นส่วนเครื่องกล"
 },
 {
  "page": "products",
  "path": [
   "seo",
   "description",
   "en"
  ],
  "old": "CNC machine spare parts, electrical and electronic equipment, and mechanical components.",
  "new": "CNC Machine Tools spare parts, electrical and electronic equipment, and mechanical components."
 },
 {
  "page": "products",
  "path": [
   "hero",
   "image"
  ],
  "old": "/site/img/products-00c123a560.jpg",
  "new": "/site/img/products-cover-v148.webp"
 },
 {
  "page": "products",
  "path": [
   "hero",
   "text",
   "th"
  ],
  "old": "จำหน่ายอะไหล่เครื่องจักร CNC อุปกรณ์ไฟฟ้า–อิเล็กทรอนิกส์ และชิ้นส่วนเครื่องกล",
  "new": "จำหน่ายอะไหล่เครื่องจักร CNC Machine Tools อุปกรณ์ไฟฟ้า–อิเล็กทรอนิกส์ และชิ้นส่วนเครื่องกล"
 },
 {
  "page": "products",
  "path": [
   "hero",
   "text",
   "en"
  ],
  "old": "CNC machine spare parts, electrical and electronic equipment, and mechanical components",
  "new": "CNC Machine Tools spare parts, electrical and electronic equipment, and mechanical components"
 },
 {
  "page": "portfolio",
  "path": [
   "seo",
   "description",
   "th"
  ],
  "old": "ตัวอย่างงานซ่อมและปรับปรุงเครื่องจักร ระบบควบคุม และอุปกรณ์ CNC",
  "new": "ตัวอย่างงานซ่อมและปรับปรุงเครื่องจักร ระบบควบคุม และอุปกรณ์ CNC Machine Tools"
 },
 {
  "page": "portfolio",
  "path": [
   "seo",
   "description",
   "en"
  ],
  "old": "Examples of machine repairs and upgrades, control systems and CNC component repairs",
  "new": "Examples of machine repairs and upgrades, control systems and CNC Machine Tools component repairs"
 },
 {
  "page": "portfolio",
  "path": [
   "hero",
   "text",
   "th"
  ],
  "old": "ตัวอย่างงานซ่อมและปรับปรุงเครื่องจักร ระบบควบคุม และอุปกรณ์ CNC",
  "new": "ตัวอย่างงานซ่อมและปรับปรุงเครื่องจักร ระบบควบคุม และอุปกรณ์ CNC Machine Tools"
 },
 {
  "page": "portfolio",
  "path": [
   "hero",
   "text",
   "en"
  ],
  "old": "Examples of machine repairs and upgrades, control systems and CNC component repairs",
  "new": "Examples of machine repairs and upgrades, control systems and CNC Machine Tools component repairs"
 },
 {
  "page": "contact",
  "path": [
   "seo",
   "title",
   "th"
  ],
  "old": "ติดต่อเรา | Absolute Design and Service",
  "new": "ติดต่อเรา | Absolute Design and Service (สอบถามและขอใบเสนอราคา)"
 },
 {
  "page": "contact",
  "path": [
   "seo",
   "title",
   "en"
  ],
  "old": "Contact Us | Absolute Design and Service",
  "new": "Contact Us | Absolute Design and Service Co., Ltd."
 },
 {
  "page": "contact",
  "path": [
   "seo",
   "description",
   "th"
  ],
  "old": "ปรึกษางานเครื่องจักร CNC สอบถามอะไหล่ และขอใบเสนอราคา",
  "new": "ติดต่อทีมงานวิศวกรเพื่อประเมินราคาซ่อมบำรุงเครื่องจักร CNC Machine Tools ระบบเมคคาทรอนิกส์ อะไหล่ หรือขอรายละเอียดข้อมูลเพิ่มเติม"
 },
 {
  "page": "contact",
  "path": [
   "seo",
   "description",
   "en"
  ],
  "old": "CNC machine service enquiries, spare parts and quotations.",
  "new": "CNC Machine Tools service enquiries, spare parts and quotations."
 },
 {
  "page": "contact",
  "path": [
   "hero",
   "text",
   "th"
  ],
  "old": "ปรึกษางานเครื่องจักร CNC สอบถามอะไหล่ และขอใบเสนอราคา",
  "new": "ปรึกษางานเครื่องจักร CNC Machine Tools สอบถามอะไหล่ และขอใบเสนอราคา"
 },
 {
  "page": "contact",
  "path": [
   "hero",
   "text",
   "en"
  ],
  "old": "CNC machine service enquiries, spare parts and quotations.",
  "new": "CNC Machine Tools service enquiries, spare parts and quotations."
 }
];

const get = (obj, path) => path.reduce((o, k) => (o == null ? undefined : o[k]), obj);
function set(obj, path, value) {
  let o = obj;
  for (const k of path.slice(0, -1)) o = o[k];
  o[path.at(-1)] = value;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const apply = process.argv.includes("--apply");
const url = process.env.DATABASE_URL ?? "";
if (!url) {
  console.error("✘ ไม่พบ DATABASE_URL — รันผ่าน npm run db:apply:demo-v148-texts");
  process.exit(1);
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

try {
  const pages = [...new Set(CHANGES.map((c) => c.page))];
  const rows = await prisma.sitePage.findMany({ where: { key: { in: pages } } });
  let updated = 0;
  for (const row of rows) {
    const data = structuredClone(row.data ?? {});
    const changed = [];
    const kept = [];
    for (const c of CHANGES.filter((x) => x.page === row.key)) {
      const cur = get(data, c.path);
      const where = c.path.join(".");
      if (cur === undefined) continue; // ยังไม่เคยบันทึกช่องนี้ → หน้าเว็บใช้ค่าเริ่มต้นใหม่อยู่แล้ว
      if (same(cur, c.new)) continue;
      if (same(cur, c.old)) {
        set(data, c.path, c.new);
        changed.push(where);
      } else kept.push(where);
    }
    // เกี่ยวกับเรา: ย่อหน้าแรกถูกแยกเป็น "ประโยคนำตัวหนา" (company.lead) + ข้อความต่อ
    // ถ้าเจ้าของแก้ย่อหน้าเองแล้ว ให้ปิดประโยคนำ (ค่าว่าง) กันข้อความซ้ำ
    if (row.key === "about" && kept.some((k) => k.startsWith("company.paragraphs")) && data.company && data.company.lead === undefined) {
      data.company.lead = { th: "", en: "" };
      changed.push("company.lead (ปิด เพราะย่อหน้าถูกแก้เองแล้ว)");
    }
    console.log(`\n■ ${row.key}`);
    for (const x of changed) console.log(`  ✔ เปลี่ยน ${x}`);
    for (const x of kept) console.log(`  • คงไว้ ${x} (ถูกแก้เองในหลังบ้าน — ตรวจเทียบกับ Demo เอง)`);
    if (!changed.length && !kept.length) console.log("  - ไม่มีอะไรต้องเปลี่ยน");
    if (apply && changed.length) {
      await prisma.sitePage.update({ where: { key: row.key }, data: { data } });
      updated++;
    }
  }
  const missing = pages.filter((p) => !rows.some((r) => r.key === p));
  if (missing.length) console.log(`\nหน้าที่ยังไม่เคยบันทึก (ใช้ค่าเริ่มต้นใหม่อัตโนมัติ): ${missing.join(", ")}`);
  console.log(apply ? `\n✔ บันทึกแล้ว ${updated} หน้า` : "\n(ดูอย่างเดียว — ใส่ --apply เพื่อเขียนจริง)");
} finally {
  await prisma.$disconnect();
}
