// นำเข้าผลงานใหม่ 16 รายการจาก Demo V148 (MEDIA-AND-PROJECT-MAP.json) เป็น "ร่าง" (ยังไม่เผยแพร่)
//   ดูก่อน (ไม่เขียนข้อมูล):  npm run db:import:demo-works
//   นำเข้าจริง:              npm run db:import:demo-works -- --apply
//   ฐานข้อมูล production:     dotenv run -q -f .env.prod -- tsx scripts/import-demo-works.mjs --apply
//
// · ไม่แตะงานเดิม 2 งาน (PLC Siemens S5 → S7-300 และ SIMODRIVE L-T 16 kW) — คง ID / slug / URL / รายละเอียดเดิม
// · ไม่ลบ ไม่ทับข้อมูล: สร้างเฉพาะ slug ที่ยังไม่มี รันซ้ำได้ (ข้ามรายการที่มีแล้ว)
// · แสดงในหน้าแรกตามลำดับเดียวกับ Demo (homeOrder จาก home_render_order) — ขึ้นหน้าแรกจริงเมื่อเผยแพร่แล้ว
// · ทุกรายการเป็นร่าง (isPublished = false) — รายละเอียดเป็นคำสรุปจาก Demo ให้เจ้าของตรวจ/เติมที่หลังบ้าน
//   > จัดการหน้าเว็บ > รายการผลงาน แล้วจึงเปิดเผยแพร่ (ห้ามเผยแพร่อัตโนมัติตามชุดส่งต่อ)
// · ไฟล์รูป/คลิปอยู่ที่ public/site/works/ (คัดลอกจาก Demo — ค่า SHA-256 ตรงกับ MEDIA-AND-PROJECT-MAP.json)
//   รูปตู้ cabinet.webp เป็นไฟล์ที่หมุนตั้งตรงแล้วใน Demo · ไม่ใช้ไฟล์ -loop.mp4 รุ่นเก่า
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const WORKS = [
  {
    "slug": "sinamics-testing",
    "category": "inspection",
    "title": "ตรวจสอบและทดสอบ SINAMICS S120",
    "titleEn": "SINAMICS S120 Inspection and Testing",
    "description": "ภาพและคลิปการตรวจสอบอุปกรณ์ พร้อมทดสอบการทำงานบนชุด Simulator",
    "descriptionEn": "",
    "coverUrl": "/site/works/inspection.jpg",
    "sortOrder": 1,
    "videos": [
      {
        "src": "/site/works/inspection-full.mp4",
        "preview": "/site/works/inspection-preview.mp4",
        "poster": "/site/works/inspection.jpg",
        "caption": "",
        "captionEn": ""
      }
    ],
    "showOnHome": true,
    "homeOrder": 1
  },
  {
    "slug": "control-cabinet",
    "category": "inspection",
    "title": "ตรวจสอบระบบควบคุม SINAMICS",
    "titleEn": "SINAMICS Control System Inspection",
    "description": "ภาพงานตรวจสอบระบบไดรฟ์และอุปกรณ์ภายในตู้ควบคุม",
    "descriptionEn": "",
    "coverUrl": "/site/works/cabinet.webp",
    "sortOrder": 2,
    "showOnHome": true,
    "homeOrder": 2
  },
  {
    "slug": "simodrive",
    "category": "inspection",
    "title": "ตรวจสอบระบบ SIEMENS SIMODRIVE 611",
    "titleEn": "SIEMENS SIMODRIVE 611 System Inspection",
    "description": "ภาพงานตรวจสอบอุปกรณ์และระบบควบคุมภายในเครื่องจักร",
    "descriptionEn": "",
    "coverUrl": "/site/works/simodrive.webp",
    "sortOrder": 3,
    "showOnHome": true,
    "homeOrder": 3
  },
  {
    "slug": "machine-inspection",
    "category": "onsite",
    "title": "ตรวจสอบการทำงานของเครื่องจักร",
    "titleEn": "Machine Operation Inspection",
    "description": "คลิปการทำงานของเครื่องจักรจากหน้างาน",
    "descriptionEn": "",
    "coverUrl": "/site/works/machine.jpg",
    "sortOrder": 4,
    "videos": [
      {
        "src": "/site/works/machine-full.mp4",
        "preview": "/site/works/machine-preview.mp4",
        "poster": "/site/works/machine.jpg",
        "caption": "",
        "captionEn": ""
      }
    ],
    "showOnHome": true,
    "homeOrder": 4
  },
  {
    "slug": "milling-test",
    "category": "mechanical",
    "title": "การทำงานของเครื่องกัด",
    "titleEn": "Milling Machine Operation",
    "description": "คลิปการทำงานของเครื่องกัดจากหน้างาน",
    "descriptionEn": "",
    "coverUrl": "/site/works/milling.jpg",
    "sortOrder": 5,
    "videos": [
      {
        "src": "/site/works/milling-full.mp4",
        "preview": "/site/works/milling-preview.mp4",
        "poster": "/site/works/milling.jpg",
        "caption": "",
        "captionEn": ""
      }
    ],
    "showOnHome": true,
    "homeOrder": 5
  },
  {
    "slug": "electrical-service",
    "category": "onsite",
    "title": "ตรวจสอบระบบไฟฟ้าเครื่องจักร",
    "titleEn": "Machine Electrical System Inspection",
    "description": "ภาพงานตรวจสอบระบบไฟฟ้า ไดรฟ์ และวงจรควบคุมเครื่องจักร",
    "descriptionEn": "",
    "coverUrl": "/site/works/service.webp",
    "sortOrder": 6,
    "showOnHome": true,
    "homeOrder": 6
  },
  {
    "slug": "double-motor-module",
    "category": "inspection",
    "title": "ตรวจสอบและทดสอบ Double Motor Module 18A / 18A",
    "titleEn": "Double Motor Module 18A / 18A Inspection and Testing",
    "description": "คลิปการตรวจสอบและทดสอบ SINAMICS Double Motor Module 18A / 18A",
    "descriptionEn": "",
    "coverUrl": "/site/works/double.jpg",
    "sortOrder": 7,
    "videos": [
      {
        "src": "/site/works/double-full.mp4",
        "preview": "/site/works/double-preview.mp4",
        "poster": "/site/works/double.jpg",
        "caption": "",
        "captionEn": ""
      }
    ],
    "showOnHome": true,
    "homeOrder": 7
  },
  {
    "slug": "electronics-workbench",
    "category": "inspection",
    "title": "ตรวจสอบอุปกรณ์อิเล็กทรอนิกส์",
    "titleEn": "Electronic Equipment Inspection",
    "description": "ตรวจสอบอุปกรณ์อิเล็กทรอนิกส์",
    "descriptionEn": "",
    "coverUrl": "/site/works/electronics-workbench.webp",
    "sortOrder": 8,
    "showOnHome": true,
    "homeOrder": 8
  },
  {
    "slug": "cnc-training",
    "category": "training",
    "title": "การอบรมการใช้งานระบบ CNC Machine Tools",
    "titleEn": "CNC Machine Tools Operation Training",
    "description": "การอบรมการใช้งานระบบ CNC Machine Tools",
    "descriptionEn": "",
    "coverUrl": "/site/works/cnc-training.webp",
    "sortOrder": 9,
    "showOnHome": true,
    "homeOrder": 9
  },
  {
    "slug": "single-motor-module",
    "category": "inspection",
    "title": "ตรวจสอบและทดสอบ SINAMICS Single Motor Module",
    "titleEn": "SINAMICS Single Motor Module Inspection and Testing",
    "description": "คลิปการตรวจสอบและทดสอบ SINAMICS Single Motor Module 18A",
    "descriptionEn": "",
    "coverUrl": "/site/works/single.jpg",
    "sortOrder": 10,
    "videos": [
      {
        "src": "/site/works/single-full.mp4",
        "preview": "/site/works/single-preview.mp4",
        "poster": "/site/works/single.jpg",
        "caption": "",
        "captionEn": ""
      }
    ],
    "showOnHome": true,
    "homeOrder": 10
  },
  {
    "slug": "siemens-drive-testing",
    "category": "inspection",
    "title": "ทดสอบ Siemens Drive ด้วย Simulator",
    "titleEn": "Siemens Drive Testing with a Simulator",
    "description": "คลิปการทดสอบ Siemens Drive บนชุด Simulator",
    "descriptionEn": "",
    "coverUrl": "/site/works/drive.jpg",
    "sortOrder": 11,
    "videos": [
      {
        "src": "/site/works/drive-full.mp4",
        "preview": "/site/works/drive-preview.mp4",
        "poster": "/site/works/drive.jpg",
        "caption": "",
        "captionEn": ""
      }
    ],
    "showOnHome": true,
    "homeOrder": 11
  },
  {
    "slug": "control-before-after",
    "category": "upgrade",
    "title": "ปรับปรุงระบบควบคุม Before–After",
    "titleEn": "Control System Upgrade: Before and After",
    "description": "ปรับปรุงระบบควบคุม Before–After",
    "descriptionEn": "",
    "coverUrl": "/site/works/control-before-after.webp",
    "sortOrder": 12,
    "showOnHome": true,
    "homeOrder": 12
  },
  {
    "slug": "spindle-alignment",
    "category": "mechanical",
    "title": "ตรวจสอบความแม่นยำของ Spindle",
    "titleEn": "Spindle Accuracy Inspection",
    "description": "ตรวจสอบความแม่นยำของ Spindle",
    "descriptionEn": "",
    "coverUrl": "/site/works/spindle-alignment.webp",
    "sortOrder": 13,
    "showOnHome": true,
    "homeOrder": 13
  },
  {
    "slug": "mechanical-service",
    "category": "mechanical",
    "title": "ซ่อมบำรุงระบบเครื่องกล",
    "titleEn": "Mechanical System Maintenance",
    "description": "ซ่อมบำรุงระบบเครื่องกล",
    "descriptionEn": "",
    "coverUrl": "/site/works/mechanical-service.webp",
    "sortOrder": 14,
    "showOnHome": true,
    "homeOrder": 14
  },
  {
    "slug": "ball-screw-service",
    "category": "mechanical",
    "title": "งานระบบ Ball Screw เครื่องจักร CNC Machine Tools",
    "titleEn": "CNC Machine Tools Ball Screw Service",
    "description": "งานระบบ Ball Screw เครื่องจักร CNC Machine Tools",
    "descriptionEn": "",
    "coverUrl": "/site/works/ball-screw-service.webp",
    "sortOrder": 15,
    "showOnHome": true,
    "homeOrder": 15
  },
  {
    "slug": "operator-panel-repair",
    "category": "repair",
    "title": "ตรวจสอบและซ่อม Operator Panel",
    "titleEn": "Operator Panel Inspection and Repair",
    "description": "ตรวจสอบและซ่อม Operator Panel",
    "descriptionEn": "",
    "coverUrl": "/site/works/operator-panel-repair.webp",
    "sortOrder": 16,
    "showOnHome": true,
    "homeOrder": 16
  }
];

const apply = process.argv.includes("--apply");
const url = process.env.DATABASE_URL ?? "";
if (!url) {
  console.error("✘ ไม่พบ DATABASE_URL — รันผ่าน npm run db:import:demo-works");
  process.exit(1);
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

try {
  const existing = new Set((await prisma.work.findMany({ select: { slug: true } })).map((w) => w.slug));
  for (const legacy of ["siemens-s5-to-s7-300-plc-upgrade", "siemens-simodrive-lt-module-16kw-repair"])
    console.log(`${existing.has(legacy) ? "✓ งานเดิม" : "! ไม่พบงานเดิม"} ${legacy} (ไม่แก้ไข)`);
  let created = 0;
  for (const w of WORKS) {
    if (existing.has(w.slug)) {
      console.log(`• ข้าม ${w.slug} — มีอยู่แล้ว`);
      continue;
    }
    console.log(`${apply ? "+ สร้าง" : "○ จะสร้าง"} ${w.slug} [${w.category}] ${w.title}`);
    if (apply) {
      await prisma.work.create({ data: { ...w, videos: w.videos ?? [], photos: [], isPublished: false } });
      created++;
    }
  }
  console.log(apply ? `\nสร้างร่างแล้ว ${created} รายการ (ยังไม่เผยแพร่)` : "\nโหมดดูก่อน — ยังไม่เขียนข้อมูล · ใส่ --apply เพื่อนำเข้าจริง");
} finally {
  await prisma.$disconnect();
}
