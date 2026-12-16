# Absolute

เว็บไซต์บริษัท 2 ภาษา (TH/EN) + ระบบหลังบ้าน + ระบบควบคุมบริษัท · Next.js 16 · Prisma 7 · PostgreSQL

![Tech stack](docs/tech-stack.svg)

| ชั้น | เทคโนโลยี |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack, cacheComponents), React 19, TypeScript 5 |
| UI | Tailwind CSS 4 · กราฟ SVG/CSS (ไม่ใช้ไลบรารีกราฟ) |
| ฐานข้อมูล | PostgreSQL 18 · Prisma 7 (`@prisma/adapter-pg`, `pg`) |
| Login / ความปลอดภัย | bcryptjs + session token (แฮชใน `admin_sessions`) · สิทธิ์รายเมนู · secret เข้ารหัส AES-256-GCM |
| เชื่อมต่อภายนอก | Microsoft Graph → SharePoint / OneDrive (ตั้งค่าในหลังบ้าน) · Puppeteer สร้าง PDF เอกสาร |
| สถิติ | เก็บเองในตาราง `page_views` (ไม่ใช้ cookie / Google Analytics) |
| เครื่องมือ | Node.js 24 · ESLint 9 · tsx · dotenv |
| Server | Ubuntu · Nginx · PM2 (blue/green) · Certbot · UFW · Fail2ban · pgAdmin 4 (Docker) |

## เริ่มต้น

```bash
bash scripts/install_dev.sh        # macOS — ติดตั้ง Node 24, PostgreSQL 18, .env.dev, migrate + seed
# Windows: powershell -ExecutionPolicy Bypass -File scripts\install_dev.ps1
npm run dev
```

ติดตั้งเอง: `npm ci --ignore-scripts && npm rebuild @prisma/engines prisma esbuild puppeteer && npx prisma generate` → สร้าง `.env.dev` (ดู `.env.example`) → `createdb absolute_dev` → `npm run db:migrate` → `npm run db:seed` → `npm run dev`

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/absolute_dev"
ADMIN_EMAIL="admin@example.com"
ADMIN_PASSWORD="dev-admin-1234"
SECRET_BOX_KEY="<openssl rand -base64 32>"
```

- ตัวแปรทั้งหมด (พร้อมคำอธิบาย) อยู่ใน `.env.example` — ไฟล์เดียวที่ commit ได้
- `.env.dev` ใช้ตอนพัฒนา · `.env.prod` / `shared/.env` ใช้บน server (ห้าม commit)
- `SECRET_BOX_KEY` (32 ไบต์ base64/hex) เข้ารหัสค่าลับที่เก็บในฐานข้อมูล เช่น Microsoft client secret
  — **เก็บสำเนาไว้นอก server และนอกชุด backup** · ทำหาย = ต้องกรอก Microsoft client secret ใหม่ในหลังบ้าน
  · **production ต้องตั้ง** (ไม่ตั้ง = แอปไม่ยอมเข้ารหัสค่าลับ, `deploy.sh` ไม่ยอม deploy, `scripts/first_deploy.sh` สร้างให้บน server)
  · dev ที่ไม่ตั้ง = ใช้กุญแจจาก `DATABASE_URL` แบบเดิม (มีคำเตือน) · ค่าเดิม (v1) เข้ารหัสใหม่เป็น v2 ให้อัตโนมัติ
  · เปลี่ยนกุญแจ: ย้ายค่าเดิมไป `SECRET_BOX_KEY_PREVIOUS` (ใช้ถอดรหัสอย่างเดียว) แล้วใส่ค่าใหม่ — ดู `scripts/README.md`
- `npm run db:seed` = ข้อมูลตัวอย่าง (dev) · `npm run db:seed:prod` ตั้ง `SEED_MODE=production` ให้ (สร้างเฉพาะบัญชีเจ้าของระบบ ไม่มีข้อมูลตัวอย่าง)
  — สคริปต์นี้ใช้รูปแบบ `VAR=value command` ของ shell (macOS / Linux / WSL / Git Bash); บน Windows `cmd`/PowerShell ให้รันใน Git Bash
  หรือ `set SEED_MODE=production&& npx dotenv run -q -f .env.prod -- prisma db seed`
- **Backup ฐานข้อมูลก่อน deploy migration `20261208160000_unify_products`** (migration ข้อมูล: รวมสินค้าบนเว็บกับ Part No. และเขียนทับสต็อกบนเว็บ)
  — `scripts/first_deploy.sh` และ `deploy.sh` backup ให้ก่อน migrate ทุกครั้ง
- เว็บไซต์ http://localhost:3000 · หลังบ้าน `/ab-admin` · ระบบควบคุมบริษัท `/control-company`
- ขึ้น server: `npm run production` (migrate → build → start) · สคริปต์ server อยู่ใน `scripts/` (ดู `scripts/README.md`)
  — Next.js ฟังเฉพาะ `127.0.0.1` บน server จึงต้องมี nginx เป็น reverse proxy (ส่ง `X-Real-IP`) · PM2 รัน 1 instance (cache ของ Next อยู่ในหน่วยความจำ)

## คำสั่ง

| คำสั่ง | ทำอะไร |
| --- | --- |
| `npm run dev` | dev server |
| `npm run build:prod` / `start:prod` / `production` | build / รัน / ทั้งหมดบน server |
| `npm run lint` | ESLint |
| `npm run db:migrate -- --name <ชื่อ>` | สร้าง migration |
| `npm run db:generate` | สร้าง Prisma Client ใหม่ |
| `npm run db:seed` / `db:seed:control` | ข้อมูลตัวอย่าง (เว็บ / ระบบควบคุมบริษัท) · `db:seed:control` ลบงานและสมุดรายวันเดิม จึงรันได้เฉพาะฐานข้อมูลชื่อ `*_dev` / `*_test` |
| `npm run db:studio` | ดูฐานข้อมูล |
| `npm run docs:help` | สร้าง `docs/user-guide.html` ใหม่ |

## ส่วนของระบบ

| ส่วน | path | หมายเหตุ |
| --- | --- | --- |
| เว็บไซต์ | `/th`, `/en` | หน้าแรก about services products portfolio contact · แก้ข้อความ/รูปได้จากหลังบ้าน |
| หลังบ้าน | `/ab-admin` | ภาพรวม ข้อความติดต่อ คำสั่งซื้อ สินค้า จัดการหน้าเว็บ สถิติ ผู้ใช้/สิทธิ์ ตั้งค่าระบบ (ข้อมูลบริษัท · Key · การจัดเก็บข้อมูล) คู่มือ |
| ระบบควบคุมบริษัท | `/control-company` | ลูกค้า ใบเสนอราคา Service Report งาน/PO สต็อก เอกสาร บัญชี · ใช้ login หลังบ้าน + สิทธิ์ `control` |
| API | `/api/public`, `/api/admin`, `/api/control-company` | ดู `docs/public-api.md` |

สินค้าบนเว็บกับระบบควบคุมบริษัทเป็นข้อมูลชุดเดียวกัน (ทุกสินค้ามี Part No. · สต็อกบนเว็บ = พร้อมขาย · ข้อมูลภายในไม่ไปหน้าเว็บ) — ดู [แผนภาพ](docs/product-stock-link.svg)

## โครงสร้าง

```
app/(site)/[lang]/     เว็บไซต์ 2 ภาษา
app/(admin)/           หลังบ้าน + หน้าเข้าสู่ระบบ
app/(control)/         ระบบควบคุมบริษัท
components/            site · admin · control
lib/                   ข้อมูล ตรวจข้อมูล สิทธิ์ (lib/control = ระบบควบคุมบริษัท)
prisma/                schema + migrations + seed
scripts/               ติดตั้ง dev / deploy server
```

## Timeline การพัฒนา

เวลาไทย · รายละเอียด `git show <commit>`

### 29–30 พ.ย. 2569

| เวลา | commit | งาน |
| --- | --- | --- |
| 29/11 22:05 | `825da30` | เริ่มโปรเจกต์ Next.js 16 |
| 29/11 23:08 | `5beb040` | หลังบ้านชุดแรก + Prisma schema + seed |
| 30/11 00:29 | `936f84b` | เมนูสินค้า บริการ เนื้อหา · ข้อมูลทั้งหมดใน PostgreSQL · `.env.dev` / `.env.prod` |
| 30/11 11:43 | `848c0c2` | เว็บไซต์ 2 ภาษา · แก้หน้าเว็บจากหลังบ้าน · ข้อความติดต่อ + ขั้นตอนงาน |
| 30/11 12:44 | `3af36ba` | slug + หน้ารายละเอียด · `npm run production` |
| 30/11 14:06 | `e55364b` | หน้าบริการหลัก · sitemap/robots · หลังบ้านโฉมใหม่ |
| 30/11 15:06 | `e9aaa96` | คู่มือการใช้งาน |

### 4–7 ธ.ค. 2569

| เวลา | commit | งาน |
| --- | --- | --- |
| 04/12 20:49 | `1624ea0` | สคริปต์ deploy + PM2 |
| 07/12 18:50 | `2b74208` | สคริปต์ตั้ง server + deploy blue/green |
| 07/12 18:57 | `038ae79` | สคริปต์ติดตั้ง dev (macOS/Windows) |
| 07/12 19:16 | `92abe27` | เชื่อมต่อ SharePoint (เก็บในฐานข้อมูล, secret เข้ารหัส) |
| 07/12 19:23 | `859e8a6` | จัดเมนูหลังบ้านใหม่ |
| 07/12 19:31 | `aed52a9` | สถิติการเข้าชมเว็บไซต์ (ไม่ใช้ cookie) |

### 8 ธ.ค. 2569 — ระบบควบคุมบริษัท

| เวลา | commit | งาน |
| --- | --- | --- |
| 00:05 | `04b3a4a` | แผนย้ายระบบ (`docs/control-company/PLAN.md`) |
| 00:11 | `27ff538` | เฟส 1: ตาราง `cc_*` · สิทธิ์ `control` · layout |
| 00:13 | `24b5af1` | เฟส 2: queries / actions / components |
| 00:15 | `8aaa683` | เฟส 3: หน้าหลักทั้งหมด |
| 00:15 | `9f65566` | เฟส 4: เอกสารและบัญชี |
| 00:17 | `1136413` | เฟส 5: พิมพ์ · API · seed |
| 00:25 | `9a034fe` | เฟส 6: ทดสอบครบ 38 หน้า · แก้สิทธิ์ข้อมูลหลุด |
| 11:49 | `16b483d` | แก้ error ตอน `npm run dev` |
| 17:50 | `69c5968` | ปุ่มกลับหลังบ้าน |
| 19:17 | `ba125ac` | คู่มือทีละขั้นในหน้าเชื่อมต่อ Microsoft |
| 19:17 | `ee5c222` | สั่งพิมพ์เอกสาร → บันทึก PDF ลง SharePoint อัตโนมัติ (Puppeteer) |
| 19:17 | `9cfb239` | เก็บไฟล์ใน OneDrive (บัญชีองค์กร) ได้ |
| 19:17 | `d3f876d` | ลิงก์ Admin ที่ส่วนท้ายเว็บไซต์ |
| 19:21 | `d9137eb` | แก้ hydration error ฟอร์มใบเสนอราคา |
| 19:33 | `1d21693` | สถิติ: ทุกหน้า หมวดที่เข้าบ่อย เส้นทางการเข้าชม และรายละเอียดรายหน้า |
| 19:39 | `e4d81ba` | เชื่อมสต็อกสินค้าบนเว็บกับระบบควบคุมบริษัท · แยก เผยแพร่ได้ / ไม่ได้ ([แผนภาพ](docs/product-stock-link.svg)) |
| 19:45 | `871559f` | ตั้งค่าระบบ 3 แท็บ: ข้อมูลบริษัท · Key · การจัดเก็บข้อมูล (Root path + path ย่อยของเอกสาร) |
| 20:19 | `b83bf8f` | สินค้าบนเว็บ + ระบบควบคุมบริษัท = ข้อมูลชุดเดียวกัน · ไม่เปิดเผยราคาซื้อ/ราคาที่เสนอ/Supplier บนเว็บ |

### 9 ธ.ค. 2569 — ตรวจและแก้ความปลอดภัย (OWASP Top 10 / ASVS L2)

| เวลา | commit | งาน |
| --- | --- | --- |
| 12:51 | `8599214` | schema ความปลอดภัย: audit log, session idle timeout, ไฟล์ภายใน (media.isPublic) |
| 13:00 | `4cd8598` | หลังบ้าน: ตรวจสิทธิ์รายเมนูทุก API · กันยกระดับสิทธิ์ผู้ใช้ · กันเดารหัสผ่าน · CSRF · audit log |
| 13:02 | `2295c21` | ระบบควบคุมบริษัท: สิทธิ์ เพิ่ม/แก้/ลบ · CSV injection · จำกัดคลังเอกสาร · PDF แยก context |
| 13:01 | `84643dc` | หน้าเว็บ: ฟอร์มติดต่อ (rate limit, ตรวจไฟล์จริง) · security headers/CSP · นโยบายความเป็นส่วนตัว |
| 12:56 | `8e64e08` | SECRET_BOX_KEY + HKDF (เข้ารหัส secret) · สิทธิ์ Microsoft แบบน้อยที่สุด |
| 13:09 | `4ee99e8` | สคริปต์ deploy/ติดตั้ง: backup เข้ารหัส · ไม่ restore อัตโนมัติ · seed production · pin เวอร์ชัน |
| 13:12 | `d231351` | nginx rate limit · PDPA retention · enquiries 403 |
| 13:27 | `808ad34` | ตรวจซ้ำรอบ 2 หลังบ้าน: login throttle แบบ lock · ยืนยันรหัสเดิม · owner ไม่ถูกลดสิทธิ์ |
| 13:29 | `8a77724` | ตรวจซ้ำรอบ 2 ระบบควบคุมบริษัท: ใบเสร็จซ้ำ · ซ่อนปุ่มตามสิทธิ์ · error page |
| 13:27 | `aaad0c3` | ตรวจซ้ำรอบ 2 หน้าเว็บ: Turnstile · public API ไม่ส่งรูป data URL · แคช 1 นาที |
| 13:35 | `0e1b737` | ตรวจซ้ำรอบ 2 deploy: host key ed25519 · SECRET_BOX_KEY บังคับใน production · nginx --nginx-only |
| 13:37 | `f6edf7c` | รวมงานรอบ 2 |
| 13:42 | `51e05a2` | ปิดรายการจากการตรวจยืนยันรอบสุดท้าย |

### 11 ธ.ค. 2569 — ปรับเมนูหลังบ้าน

| เวลา | commit | งาน |
| --- | --- | --- |
| 13:12 | `8a0a639` | เมนูซ้าย: **เนื้อหา** แยกเป็นเมนูของตัวเอง ถัดจาก **จัดการหน้าเว็บ** (รายการเนื้อหา · จัดกลุ่มเนื้อหา) |

### Migration

| migration | เพิ่มอะไร |
| --- | --- |
| `20261129172541_init` | ตารางหลังบ้าน |
| `20261130010000_i18n` | ช่องภาษาอังกฤษ |
| `20261130030000_website_cms` | หน้าเว็บ รูป ผลงาน ข้อความติดต่อ |
| `20261130050000_enquiry_workflow` | ขั้นตอนงานข้อความติดต่อ |
| `20261130060000_product_website` | ข้อมูลสินค้าบนเว็บ |
| `20261130070000_slugs` | slug |
| `20261207120000_microsoft_integration` | การเชื่อมต่อ SharePoint |
| `20261207130000_page_views` | สถิติการเข้าชม |
| `20261207140000_control_company` | ตาราง `cc_*` ระบบควบคุมบริษัท |
| `20261208130000_microsoft_onedrive` | เลือกเก็บไฟล์ใน OneDrive |
| `20261208140000_product_cc_link` | ผูกสินค้าบนเว็บกับ Part No. + เผยแพร่ได้/ไม่ได้ |
| `20261208150000_storage_paths` | path ย่อยของเอกสารแต่ละประเภท |
| `20261208160000_unify_products` | (ข้อมูล) รวมสินค้าบนเว็บกับ Part No. เป็นชุดเดียวกัน |
| `20261209100000_security_hardening` | audit log · session idle timeout · media.isPublic |
| `20261209110000_enquiry_created_index` | index ข้อความติดต่อ (rate limit / retention) |
| `20261209120000_media_private_backfill` | (ข้อมูล) ไฟล์ภายในที่ค้างเป็น private |

## หมายเหตุนักพัฒนา

- Next.js 16 เปลี่ยน API หลายจุด ดู `node_modules/next/dist/docs/` · หน้าที่อ่านฐานข้อมูลต้องอยู่ใน `<Suspense>` + `await connection()`
- Prisma 7: ตั้ง URL ใน `prisma.config.ts` · client อยู่ที่ `generated/prisma` · แก้ schema แล้วรัน `npm run db:generate`
- ดึงโค้ดที่มี migration ใหม่ → `npm run db:migrate` แล้วลบ `.next`



tranfer repo ไป Absolute design