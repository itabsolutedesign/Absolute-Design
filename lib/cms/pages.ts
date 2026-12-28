// เนื้อหาที่แก้ไขได้ของแต่ละหน้าเว็บ (ค่าเริ่มต้น = ข้อความจากต้นแบบ website-review-v147)
// เพิ่ม/ลดช่องได้ที่ไฟล์นี้ หน้าแก้ไขในหลังบ้านจะสร้างฟอร์มตามนี้ให้อัตโนมัติ
import { group, image, list, select, text, textarea, type Fields } from "./fields";

export const ICONS = [
  { value: "wrench", label: "ประแจ (ซ่อม)" },
  { value: "settings", label: "เฟือง (ตั้งค่า)" },
  { value: "cpu", label: "ชิป (อิเล็กทรอนิกส์)" },
  { value: "package", label: "กล่อง (อะไหล่)" },
  { value: "zap", label: "สายฟ้า (ไฟฟ้า)" },
  { value: "gauge", label: "มาตรวัด (ประสิทธิภาพ)" },
] as const;
export type IconName = (typeof ICONS)[number]["value"];

const icon = (def: IconName) => select("ไอคอน", ICONS, def);

// ───────── ส่วนหัว / ส่วนท้าย (ใช้ทุกหน้า) ─────────
export const layoutPage = {
  brand: group("โลโก้และชื่อ", {
    short: text("ชื่อบริษัทข้างโลโก้ (ส่วนหัว)", "ABSOLUTE DESIGN AND SERVICE CO., LTD.", "ABSOLUTE DESIGN AND SERVICE CO., LTD."),
  }),
  nav: group("เมนู", {
    home: text("หน้าแรก", "หน้าแรก", "Home", { max: 40 }),
    about: text("เกี่ยวกับเรา", "เกี่ยวกับเรา", "About Us", { max: 40 }),
    services: text("บริการ", "บริการ", "Services", { max: 40 }),
    products: text("สินค้า", "สินค้า", "Products", { max: 40 }),
    portfolio: text("ผลงาน", "ผลงานของเรา", "Our Work", { max: 40 }),
    contact: text("ติดต่อเรา", "ติดต่อเรา", "Contact Us", { max: 40 }),
    news: text("บทความ/ข่าวสาร (ลิงก์ในส่วนท้าย)", "บทความและข่าวสาร", "News & Articles", { max: 40 }),
    privacy: text("นโยบายความเป็นส่วนตัว", "นโยบายความเป็นส่วนตัว", "Privacy Policy", { max: 60 }),
  }),
  footer: group("ส่วนท้าย", {
    hours: text("เวลาติดต่อ", "⏰ ติดต่อได้ทุกวัน 08:30–17:30 น.", "⏰ Contact us daily, 08:30–17:30 (Thailand time)"),
    appointment: text(
      "หมายเหตุการนัดหมาย",
      "งานนอกเวลาหรือบริการหน้างาน กรุณานัดหมายล่วงหน้า",
      "Please arrange an appointment in advance for out-of-hours or on-site service."
    ),
    quickLinks: text("หัวข้อเมนูลัด", "การนำทาง", "Quick Links", { max: 40 }),
    contact: text("หัวข้อช่องทางติดต่อ", "ช่องทางติดต่อ", "Contact", { max: 40 }),
    rights: text("ข้อความลิขสิทธิ์", "สงวนลิขสิทธิ์ทั้งหมด", "All Rights Reserved.", { max: 80 }),
    allProducts: text("ลิงก์สินค้าทั้งหมด", "สินค้าทั้งหมด", "All Products", { max: 40 }),
    ourServices: text("ลิงก์บริการของเรา", "บริการของเรา", "Our Services", { max: 40 }),
    admin: text("ลิงก์เข้าระบบหลังบ้าน", "Admin", "Admin", { max: 40 }),
  }),
  channels: group("ช่องทางติดต่อ (ใช้ในส่วนท้ายและหน้าติดต่อเรา)", {
    phone: text("คำว่า โทรศัพท์", "โทรศัพท์", "Phone", { max: 40 }),
    email: text("คำว่า อีเมล", "อีเมล", "Email", { max: 40 }),
    lineText: text("คำอธิบาย LINE", "สอบถามบริการทาง LINE", "Service enquiries via LINE", { max: 80 }),
    qrText: text("คำอธิบายปุ่ม QR", "QR สำหรับติดต่อ", "Contact QR Code", { max: 80 }),
    qrAdd: text("คำอธิบายในหน้าต่าง QR", "QR สำหรับเพิ่มผู้ติดต่อ", "Add this contact using the QR code", { max: 80 }),
    qrSave: text("ปุ่มบันทึกรูป QR", "บันทึกรูป QR", "Save QR Image", { max: 40 }),
    qrWhatsapp: image("รูป QR WhatsApp", "/site/qr-whatsapp.jpg"),
    qrWechat: image("รูป QR WeChat", "/site/qr-wechat.jpg"),
    qrName: text("ชื่อเจ้าของ QR (ข้อความแทนรูป)", "Mr.Benz", "Mr.Benz", { max: 60 }),
  }),
} satisfies Fields;

// ───────── หน้าแรก ─────────
export const homePage = {
  seo: group("SEO (ชื่อแท็บและคำอธิบายใน Google)", {
    title: text("ชื่อหน้า", "ผู้เชี่ยวชาญด้านเครื่องจักร CNC Machine Tools | Absolute Design and Service", "CNC Machine Tool Specialists | Absolute Design and Service"),
    description: textarea(
      "คำอธิบาย",
      "ผู้เชี่ยวชาญด้านเครื่องจักรกลและเทคโนโลยีเมคคาทรอนิกส์ ให้บริการ Overhaul, อัปเกรดระบบ CNC Machine Tools, งานซ่อมอิเล็กทรอนิกส์และจัดหาอะไหล่เครื่องจักร",
      "CNC Machine Tools machinery and mechatronics technology experts. Providing CNC Machine Tools overhaul, upgrades, retrofitting, electronic repairs and spare parts.",
      { max: 300, rows: 3 }
    ),
  }),
  hero: group("ส่วนเปิด", {
    image: image("ภาพพื้นหลัง", "/site/home-hero.jpg"),
    before: text("หัวข้อ ก่อนคำเน้น", "ผู้เชี่ยวชาญด้านเครื่องจักร ", "", {
      help: "เว้นวรรคท้ายข้อความถ้าต้องการช่องว่างก่อนคำเน้น · ภาษาอังกฤษว่าง = ไม่มีข้อความก่อนคำเน้น (ไม่ใช้ภาษาไทยแทน)",
      noFallback: true,
    }),
    accent: text("คำเน้น (สีเขียว)", "CNC Machine Tools", "CNC", { max: 60 }),
    after: text("หัวข้อ หลังคำเน้น", "", " Machine Tool Specialists", {
      help: "เว้นวรรคต้นข้อความถ้าต้องการช่องว่างหลังคำเน้น · ภาษาอังกฤษว่าง = ไม่มีข้อความหลังคำเน้น",
      noFallback: true,
    }),
    support: textarea(
      "คำอธิบาย (1 บรรทัด = 1 แถว)",
      "บริการแก้ไขปัญหา ซ่อมบำรุง Overhaul และ Retrofit พร้อมจัดหาอะไหล่\nครอบคลุมระบบควบคุม ไฟฟ้า และเครื่องกล",
      "Troubleshooting, maintenance, overhaul and retrofit, with spare parts sourcing\nCovering control, electrical and mechanical systems",
      { max: 500, rows: 3 }
    ),
    benefit: text("ข้อความเน้นท้าย", "ช่วยให้เครื่องจักรทำงานได้อย่างมีประสิทธิภาพ", "Helping your machines run efficiently"),
  }),
  services: group("บริการหลัก", {
    label: text("ชื่อส่วน (สำหรับโปรแกรมอ่านหน้าจอ)", "บริการของเรา", "Our Services", { max: 60 }),
    linkText: text("ข้อความลิงก์ในการ์ด", "ดูรายละเอียดบริการ", "Service Details", { max: 60 }),
    cards: list(
      "การ์ดบริการ",
      "การ์ด",
      {
        icon: icon("wrench"),
        title: text("หัวข้อ", "", ""),
        text: textarea("คำอธิบาย", "", "", { max: 400, rows: 3 }),
      },
      [
        {
          icon: "wrench",
          title: { th: "ซ่อมบำรุงและฟื้นฟูเครื่องจักร", en: "Machine Maintenance and Restoration" },
          text: {
            th: "แก้ไขปัญหาและฟื้นฟูสภาพเครื่องจักร ให้ทำงานได้อย่างมีประสิทธิภาพและเหมาะกับความต้องการในการผลิต",
            en: "Resolve faults and restore machine condition to support efficient production.",
          },
        },
        {
          icon: "settings",
          title: { th: "ปรับปรุงระบบควบคุม", en: "Control System Upgrades" },
          text: {
            th: "ปรับปรุงระบบไฟฟ้าและโปรแกรมควบคุม เพื่อเพิ่มประสิทธิภาพ รองรับการใช้งานและการบำรุงรักษาในระยะยาว",
            en: "Upgrade electrical systems and control programs to improve efficiency and support long-term operation and maintenance.",
          },
        },
        {
          icon: "cpu",
          title: { th: "ซ่อมอุปกรณ์อิเล็กทรอนิกส์และมอเตอร์", en: "Electronics and Motor Repair" },
          text: {
            th: "ตรวจสอบ แก้ไข และซ่อมแซม HMI, Controller, Power Module และ Servo Motor พร้อมทดสอบการทำงานด้วย Simulator เฉพาะทาง",
            en: "Inspection, troubleshooting and repair of HMI, controllers, power modules and servo motors, with dedicated simulator testing.",
          },
        },
        {
          icon: "package",
          title: { th: "จัดหาอะไหล่เครื่องจักร", en: "Machine Spare Parts" },
          text: {
            th: "จัดหาอุปกรณ์ไฟฟ้า อิเล็กทรอนิกส์ และชิ้นส่วนเครื่องกล ทั้งมือสองและปรับสภาพ ให้ตรงกับระบบที่ใช้งาน",
            en: "Used and refurbished electrical, electronic and mechanical parts matched to your machine and system.",
          },
        },
      ],
      { max: 8 }
    ),
  }),
  cta: group("ชวนติดต่อ", {
    title: text("หัวข้อ", "ปรึกษางานเครื่องจักรกับเรา", "Discuss Your Machine Service Requirements"),
    text: textarea(
      "คำอธิบาย",
      "ทีมงานพร้อมให้คำปรึกษา ประเมินงานซ่อม และวางแนวทางปรับปรุงเครื่องจักรตามความต้องการของคุณ",
      "Our team can assess repairs and plan machine upgrades to suit your requirements.",
      { max: 400, rows: 2 }
    ),
    button: text("ปุ่ม", "ติดต่อทีมงาน", "Contact Our Team", { max: 60 }),
  }),
} satisfies Fields;

// ───────── เกี่ยวกับเรา ─────────
export const aboutPage = {
  seo: group("SEO", {
    title: text("ชื่อหน้า", "เกี่ยวกับบริษัท | งานซ่อม Retrofit และบำรุงรักษา CNC Machine Tools", "About Us | CNC Machine Tools Repair, Retrofit & Maintenance"),
    description: textarea(
      "คำอธิบาย",
      "ความสามารถด้านวิศวกรรม งานฟื้นฟูระบบเครื่องกล งานซ่อมอิเล็กทรอนิกส์ และระบบควบคุมไฟฟ้าสำหรับเครื่องจักร CNC Machine Tools",
      "Absolute Design and Service Co., Ltd. provides complete CNC machine and mechatronics services.",
      { max: 300, rows: 3 }
    ),
  }),
  opening: group("ส่วนเปิด", {
    image: image("ภาพพื้นหลัง", "/site/img/about-16aac3bb71.jpg"),
    title: text("หัวข้อ", "เกี่ยวกับเรา", "About Us", { max: 80 }),
    company: text("ชื่อบริษัท", "บริษัท แอ็บโซลูท ดีไซน์ แอนด์ เซอร์วิส จำกัด", "Absolute Design and Service Co., Ltd."),
  }),
  company: group("เกี่ยวกับบริษัท", {
    eyebrow: text("ข้อความเล็กด้านบน", "เกี่ยวกับบริษัท", "Our Company", { max: 80 }),
    title: text("หัวข้อ", "ความเชี่ยวชาญด้านเครื่องจักร CNC Machine Tools", "Expertise in CNC Machine Tools"),
    lead: text(
      "ข้อความเน้นต้นย่อหน้าแรก (ตัวหนา)",
      "ด้วยประสบการณ์ด้านเครื่องจักร CNC Machine Tools มากกว่า 15 ปี",
      "With over 15 years of experience in CNC Machine Tools,",
      { max: 200 }
    ),
    paragraphs: textarea(
      "เนื้อหา (1 บรรทัด = 1 ย่อหน้า · ใส่ | เพื่อขึ้นบรรทัดใหม่ภายในย่อหน้าแรก)",
      "เราให้บริการระบบเมคคาทรอนิกส์ ครอบคลุมงานเครื่องกล ไฟฟ้า อิเล็กทรอนิกส์ และระบบควบคุม | ตั้งแต่การซ่อมบำรุงและฟื้นฟูเครื่องจักร ไปจนถึง Retrofit และการจัดหาอะไหล่\nเราประเมินสภาพเครื่องและความต้องการใช้งาน เพื่อวางแนวทางซ่อมและปรับปรุงระบบ พร้อมตรวจสอบและทดสอบตามขอบเขตงานก่อนส่งมอบ",
      "we provide mechatronics services across mechanical, electrical, electronic and control systems, | from maintenance and restoration to retrofits and parts sourcing.\nWe assess machine condition and operating requirements to plan repairs and system upgrades, with inspection and testing within the agreed scope before handover.",
      { max: 3000, rows: 6, help: "แต่ละบรรทัดจะเป็น 1 ย่อหน้า · | ในย่อหน้าแรก = ขึ้นบรรทัดใหม่ (ตามแบบ Demo)" }
    ),
    link: text("ลิงก์ไปหน้าผลงาน", "ดูตัวอย่างงานของเรา →", "Explore Our Work →", { max: 80 }),
  }),
  process: group("แนวทางการทำงาน", {
    eyebrow: text("ข้อความเล็กด้านบน", "แนวทางการทำงาน", "Our Approach", { max: 80 }),
    title: text("หัวข้อ", "ดูแลตั้งแต่ประเมินงานจนถึงส่งมอบ", "From Assessment to Handover"),
    text: textarea(
      "คำอธิบาย",
      "กำหนดขอบเขตงานให้ชัดเจน และเลือกแนวทางที่เหมาะกับเครื่องจักรและกระบวนการผลิต",
      "A clear scope of work and an approach suited to the machine and production process.",
      { max: 400, rows: 2 }
    ),
    steps: list(
      "ขั้นตอน",
      "ขั้นตอน",
      { title: text("หัวข้อ", "", ""), text: textarea("คำอธิบาย", "", "", { max: 400, rows: 2 }) },
      [
        {
          title: { th: "ประเมินและวางแผน", en: "Assess and Plan" },
          text: {
            th: "ตรวจสอบสภาพเครื่องจักรและระบบควบคุม เพื่อกำหนดแนวทางซ่อมและประเมินค่าใช้จ่าย",
            en: "Assess the machine and control system to define the work and estimate costs.",
          },
        },
        {
          title: { th: "ซ่อมและปรับปรุงระบบ", en: "Repair or Upgrade" },
          text: {
            th: "ดำเนินงานแก้ไขและปรับปรุงระบบเครื่องกล ไฟฟ้า หรืออิเล็กทรอนิกส์",
            en: "Troubleshoot and upgrade mechanical, electrical or electronic systems.",
          },
        },
        {
          title: { th: "ตรวจสอบและทดสอบ", en: "Inspect and Test" },
          text: {
            th: "ทดสอบอุปกรณ์ด้วย Simulator หรือตรวจสอบการทำงานของระบบอย่างละเอียด",
            en: "Test components with dedicated simulators or inspect system operation in detail.",
          },
        },
        {
          title: { th: "ติดตั้งและทดสอบใช้งาน", en: "Installation and Commissioning" },
          text: {
            th: "ติดตั้ง ทดสอบระบบ และทดลองงานผลิตจริงตามขอบเขตที่ตกลง",
            en: "Install and test the system, with production trials within the agreed scope.",
          },
        },
        {
          title: { th: "ให้คำปรึกษาและช่วยเหลือออนไลน์", en: "Online Support" },
          text: {
            th: "ให้คำแนะนำ ช่วยตรวจสอบและแก้ไขปัญหา พร้อมติดตามงานผ่านช่องทางออนไลน์",
            en: "Online advice, fault diagnosis, troubleshooting and follow-up support.",
          },
        },
      ],
      { max: 10 }
    ),
  }),
  oneStop: group("บริการครบวงจร", {
    eyebrow: text("ข้อความเล็กด้านบน", "ONE STOP SERVICE", "ONE STOP SERVICE", { max: 80 }),
    title: text("หัวข้อ", "ดูแลเครื่องจักร CNC Machine Tools ครบวงจร", "Complete CNC Machine Tool Solutions"),
    text: textarea(
      "คำอธิบาย",
      "ตั้งแต่งานออกแบบ ซ่อมแซมและฟื้นฟูเครื่องจักร ไปจนถึงปรับปรุงระบบควบคุมและจัดหาอะไหล่ ให้เหมาะกับความต้องการในการผลิต",
      "Machine design, repairs and restoration, control system upgrades and parts sourcing to meet your production needs.",
      { max: 500, rows: 3 }
    ),
    link: text("ลิงก์ไปหน้าบริการ", "บริการของเรา →", "Our Services →", { max: 80 }),
    items: list(
      "ความสามารถ",
      "รายการ",
      { icon: icon("cpu"), text: text("ข้อความ", "", "") },
      [
        { icon: "cpu", text: { th: "ออกแบบระบบเครื่องกลและระบบไฟฟ้า", en: "Mechanical and Electrical System Design" } },
        { icon: "settings", text: { th: "ซ่อมและฟื้นฟูความแม่นยำของเครื่องจักร", en: "Machine Repair and Accuracy Restoration" } },
        { icon: "wrench", text: { th: "ซ่อมอุปกรณ์อิเล็กทรอนิกส์และมอเตอร์", en: "Electronics and Motor Repair" } },
        { icon: "zap", text: { th: "ปรับปรุงระบบ CNC / PLC และระบบควบคุมไฟฟ้า", en: "CNC / PLC and Electrical Control System Upgrades" } },
        { icon: "gauge", text: { th: "ปรับปรุงเครื่องจักรให้ทำงานอย่างมีประสิทธิภาพ", en: "Machine Upgrades for Efficient Operation" } },
      ],
      { max: 10 }
    ),
  }),
  cta: group("ชวนติดต่อ", {
    title: text("หัวข้อ", "วางแผนซ่อมหรือปรับปรุงเครื่องจักร", "Planning Machine Repairs or Upgrades"),
    text: textarea(
      "คำอธิบาย",
      "ติดต่อทีมงานเพื่อปรึกษาแนวทาง ประเมินขอบเขตงาน และขอใบเสนอราคา",
      "Contact our team to discuss the work and request a quotation.",
      { max: 400, rows: 2 }
    ),
    button: text("ปุ่ม", "ติดต่อทีมงาน →", "Contact Our Team →", { max: 60 }),
  }),
} satisfies Fields;

// ───────── บริการ ─────────
const photo = { src: image("รูป", ""), caption: text("คำอธิบายรูป", "", "") };
const ph = (src: string, th: string, en: string) => ({ src, caption: { th, en } });

export const servicesPage = {
  seo: group("SEO", {
    title: text("ชื่อหน้า", "ซ่อมบำรุง แก้ไขปัญหา และอัปเกรดเครื่องจักร CNC Machine Tools", "CNC Machine Tools Maintenance, Troubleshooting and Upgrades"),
    description: textarea(
      "คำอธิบาย",
      "ครอบคลุมงาน Overhaul และ Retrofit ระบบเครื่องกล ระบบไฟฟ้า และระบบควบคุม พร้อมซ่อมอิเล็กทรอนิกส์และจัดหาอะไหล่",
      "CNC machine maintenance, troubleshooting and upgrades, covering overhaul and retrofit of mechanical, electrical and control systems.",
      { max: 300, rows: 3 }
    ),
  }),
  hero: group("ส่วนเปิด", {
    image: image("ภาพพื้นหลัง", "/site/img/services-8e94c0c136.jpg"),
    title: text("หัวข้อ", "บริการของเรา", "Our Services", { max: 80 }),
    headline: text(
      "หัวข้อรอง (ครอบคำด้วย *...* เพื่อเน้นสีเขียว)",
      "ซ่อมบำรุง แก้ไขปัญหา และอัปเกรดเครื่องจักร *CNC Machine Tools*",
      "CNC Machine Tools Maintenance, Troubleshooting and Upgrades"
    ),
    intro: textarea(
      "คำอธิบาย (1 บรรทัด = 1 ช่วง)",
      "ครอบคลุมงาน Overhaul และ Retrofit ระบบเครื่องกล ระบบไฟฟ้า และระบบควบคุม\nพร้อมซ่อมอิเล็กทรอนิกส์และจัดหาอะไหล่",
      "Overhaul and retrofit of mechanical, electrical and control systems, with electronics repair and spare parts sourcing.",
      { max: 600, rows: 3 }
    ),
  }),
  scope: group("ขอบเขตบริการ", {
    title: text("หัวข้อ", "ขอบเขตบริการ", "Service Scope", { max: 80 }),
    nextPhoto: text("คำอธิบายปุ่มดูรูปถัดไป", "ดูภาพถัดไป", "View next photo", { max: 60 }),
    details: text("ลิงก์ไปหน้าบริการ (ใต้การ์ด)", "ดูรายละเอียดบริการ ↗", "View service details ↗", { max: 60 }),
    cards: list(
      "การ์ดบริการ",
      "การ์ด",
      {
        icon: icon("settings"),
        title: text("หัวข้อ", "", ""),
        slug: text("ลิงก์หน้าบริการ /services/<slug> (ใส่เฉพาะช่องไทย, ว่าง = สร้างจากหัวข้อภาษาอังกฤษ)", "", "", { max: 80 }),
        photos: list("รูปภาพ", "รูป", photo, [], { max: 12 }),
        text: textarea("คำอธิบาย", "", "", { max: 600, rows: 3 }),
        bullets: textarea("รายการ (1 บรรทัด = 1 ข้อ)", "", "", { max: 1500, rows: 5 }),
        detail: textarea("รายละเอียดเพิ่มเติม (แสดงเฉพาะหน้าบริการ, เว้นบรรทัดว่าง = ขึ้นย่อหน้าใหม่)", "", "", { max: 6000, rows: 8 }),
      },
      [
        {
          icon: "settings",
          slug: { th: "mechanical-maintenance", en: "" },
          detail: { th: "", en: "" },
          title: { th: "ซ่อมบำรุงและฟื้นฟูระบบเครื่องกล", en: "Mechanical Maintenance and Restoration" },
          photos: [
            ph("/site/img/services-d5c8f693c1.jpg", "งานระบบเครื่องกลและชิ้นส่วนเครื่องจักร", "Mechanical service and machine components"),
            ph("/site/img/services-fd5bddb48e.jpg", "งานถอดประกอบระบบเครื่องกล", "Mechanical system disassembly"),
            ph("/site/img/services-83bd7962c7.jpg", "ตรวจสอบความแม่นยำของชุดหัวจับ", "Chuck accuracy inspection"),
          ],
          text: {
            th: "แก้ไขปัญหาและฟื้นฟูความแม่นยำ เพื่อให้เครื่องจักรทำงานได้อย่างมีประสิทธิภาพ",
            en: "Resolve mechanical faults and restore accuracy to keep machines operating efficiently.",
          },
          bullets: {
            th: "ระบบเครื่องกล พร้อมตรวจสอบและปรับตั้งความแม่นยำของเครื่องจักร\nGuideway, Ball Screw / Lead Screw และ Bearing\nSpindle\nระบบหล่อลื่น ไฮดรอลิก และระบบระบายความร้อน",
            en: "Mechanical systems, including machine accuracy inspection and adjustment\nGuideways, Ball Screws / Lead Screws and Bearings\nSpindles\nLubrication, hydraulic and cooling systems",
          },
        },
        {
          icon: "zap",
          slug: { th: "electrical-control-systems", en: "" },
          detail: { th: "", en: "" },
          title: { th: "ซ่อมบำรุงและอัปเกรดระบบไฟฟ้า–ระบบควบคุม", en: "Electrical and Control System Maintenance and Upgrades" },
          photos: [
            ph("/site/img/services-ddc56ad37d.svg", "ระบบควบคุมก่อนและหลังปรับปรุง", "Control system before and after upgrade"),
            ph("/site/img/services-e0dcfa12bc.svg", "ระบบไฟฟ้าก่อนและหลังปรับปรุง", "Electrical system before and after upgrade"),
          ],
          text: {
            th: "แก้ไขปัญหาและปรับปรุงระบบเดิม รวมถึงงาน Retrofit เพื่อรองรับการใช้งานและการบำรุงรักษาในระยะยาว",
            en: "Resolve faults and improve existing systems, including retrofits to support long-term operation and maintenance.",
          },
          bullets: {
            th: "ระบบไฟฟ้าและอิเล็กทรอนิกส์\nแก้ไขและปรับปรุงโปรแกรมควบคุมเครื่องจักร\nออกแบบและปรับปรุงระบบควบคุมไฟฟ้า\nติดตั้งและทดสอบการทำงาน",
            en: "Electrical and electronic systems\nMachine control program corrections and improvements\nElectrical control system design and upgrades\nInstallation and functional testing",
          },
        },
        {
          icon: "wrench",
          slug: { th: "electronics-motor-repair", en: "" },
          detail: { th: "", en: "" },
          title: { th: "ตรวจสอบ ซ่อมอุปกรณ์อิเล็กทรอนิกส์ และมอเตอร์", en: "Electronics and Motor Inspection and Repair" },
          photos: [
            ph("/site/img/services-0114a040a3.jpg", "งานซ่อม HMI และ Controller", "HMI and controller repair"),
            ph("/site/img/services-b1c47a6bbc.jpg", "งานซ่อม Drive และ Power Module", "Drive and power module repair"),
            ph("/site/img/services-aee4d8f5b9.jpg", "งานซ่อมมอเตอร์", "Motor repair"),
            ph("/site/img/services-b15e0ded20.png", "Simulator สำหรับทดสอบอุปกรณ์", "Component testing simulator"),
          ],
          text: {
            th: "ตรวจหาสาเหตุ แก้ไขและซ่อมแซมอุปกรณ์สำหรับเครื่องจักร CNC Machine Tools พร้อมทดสอบด้วย Simulator เฉพาะทางตามประเภทอุปกรณ์",
            en: "Diagnose faults and repair CNC Machine Tools components, with dedicated simulator testing appropriate to the equipment.",
          },
          bullets: {
            th: "HMI, Operator Panel และ Controller\nDrive, Power Module และอุปกรณ์อิเล็กทรอนิกส์ของเครื่องจักร\nServo Motor และ Induction Motor",
            en: "HMI, operator panels and controllers\nDrives, power modules and machine electronics\nServo motors and induction motors",
          },
        },
        {
          icon: "package",
          slug: { th: "spare-parts", en: "" },
          detail: { th: "", en: "" },
          title: { th: "จัดหาอะไหล่และอุปกรณ์เครื่องจักร", en: "Spare Parts and Machine Components" },
          // รูปที่แก้แล้วใน Demo V148 (เอาขวดสเปรย์กับกระดาษสีฟ้าออก เก็บสติกเกอร์ VOID เดิม)
          photos: [ph("/site/img/services-spares-cleaned-v2.webp", "อุปกรณ์พร้อมส่งมอบ", "Equipment prepared for delivery")],
          text: {
            th: "จัดหาอะไหล่และอุปกรณ์ให้ตรงกับระบบที่ใช้งาน หรือใช้ทดแทนอุปกรณ์เดิม สำหรับงานซ่อมบำรุงและปรับปรุงเครื่องจักร",
            en: "Source spare parts and equipment matched to the system in use, or suitable replacements, for machine maintenance and upgrades.",
          },
          bullets: {
            th: "CNC Controller, Drive - Power Module และมอเตอร์\nอะไหล่และอุปกรณ์ไฟฟ้า–อิเล็กทรอนิกส์\nชิ้นส่วนและอุปกรณ์เครื่องกล",
            en: "CNC controllers, drives, power modules and motors\nElectrical and electronic spare parts and equipment\nMechanical parts and equipment",
          },
        },
      ],
      { max: 10 }
    ),
  }),
  onsite: group("บริการหน้างาน", {
    title: text("หัวข้อ", "บริการหน้างานและการส่งมอบ", "Onsite Service and Delivery"),
    text: textarea(
      "คำอธิบาย",
      "ประเมิน ตรวจสอบ และแก้ไขปัญหาหน้างาน พร้อมติดตั้ง ทดสอบ และส่งมอบอุปกรณ์หรืออะไหล่",
      "Onsite assessment, inspection and troubleshooting, with installation, testing and delivery of equipment or spare parts.",
      { max: 600, rows: 3 }
    ),
    link: text("ลิงก์นัดหมาย", "นัดหมายทีมงาน →", "Arrange a Visit →", { max: 80 }),
    photos: list(
      "รูปภาพ (2 รูป)",
      "รูป",
      photo,
      [
        ph("/site/img/services-7cc00db3b3.jpg", "บริการตรวจสอบระบบควบคุมที่หน้างาน", "Onsite control system inspection"),
        ph("/site/img/services-eab4531428.jpg", "เตรียมอุปกรณ์สำหรับส่งมอบ", "Equipment prepared for delivery"),
      ],
      { max: 4 }
    ),
  }),
  cta: group("ชวนติดต่อ", {
    title: text("หัวข้อ", "เราพร้อมช่วยดูแลเครื่องจักรของคุณ", "We Are Here to Support Your Machines"),
    text: textarea(
      "คำอธิบาย",
      "ปรึกษาทีมงานของเรา เพื่อประเมินปัญหาและวางแนวทางที่เหมาะกับเครื่องจักรและการใช้งานของคุณ",
      "Talk to our team to assess the problem and plan an approach suited to your machine and operating requirements.",
      { max: 400, rows: 2 }
    ),
    primary: text("ปุ่มหลัก", "ปรึกษางานซ่อม / อัปเกรด", "Discuss Repairs / Upgrades", { max: 60 }),
    secondary: text("ปุ่มรอง", "ดูผลงานของเรา", "Explore Our Work", { max: 60 }),
  }),
  list: group("รายการบริการจากหลังบ้าน (หลังบ้าน > บริการ > รายการบริการ)", {
    show: select("แสดงบนหน้าบริการ", [{ value: "yes", label: "แสดง" }, { value: "no", label: "ไม่แสดง" }] as const, "yes"),
    title: text("หัวข้อ", "รายการบริการ", "Our Service List", { max: 80 }),
    text: text("คำอธิบาย", "เลือกดูรายละเอียดของแต่ละบริการ", "Select a service to see its details", { max: 300 }),
    all: text("ปุ่มทั้งหมด", "ทั้งหมด", "All", { max: 30 }),
    details: text("ลิงก์รายละเอียด", "ดูรายละเอียด ↗", "View details ↗", { max: 40 }),
    empty: text("เมื่อไม่มีบริการ", "ยังไม่มีบริการในกลุ่มนี้", "No services in this group yet", { max: 120 }),
  }),
  detail: group("หน้าบริการแต่ละรายการ (/services/<slug>)", {
    back: text("ลิงก์กลับ", "← บริการทั้งหมด", "← All Services", { max: 60 }),
    showPrice: select("แสดงราคาบริการ", [{ value: "no", label: "ไม่แสดง (ให้สอบถาม)" }, { value: "yes", label: "แสดง" }] as const, "no"),
    price: text("หัวข้อราคา", "ราคาเริ่มต้น", "Starting price", { max: 40 }),
    currency: text("หน่วยเงิน", "บาท", "THB", { max: 20 }),
    priceUnknown: text("เมื่อไม่แสดงราคา", "ติดต่อสอบถามราคา", "Enquire for price", { max: 60 }),
    duration: text("หัวข้อระยะเวลา", "ระยะเวลาโดยประมาณ", "Estimated duration", { max: 40 }),
    hours: text("หน่วยชั่วโมง", "ชั่วโมง", "h", { max: 20 }),
    minutes: text("หน่วยนาที", "นาที", "min", { max: 20 }),
    code: text("หัวข้อรหัสบริการ", "รหัสบริการ", "Service code", { max: 40 }),
    contactTitle: text("หัวข้อกล่องติดต่อ", "สนใจบริการนี้", "Interested in this service?", { max: 80 }),
    contactText: text("ข้อความกล่องติดต่อ", "ติดต่อทีมงานเพื่อประเมินงานและขอใบเสนอราคา", "Contact our team for an assessment and a quotation.", { max: 300 }),
    contactButton: text("ปุ่มติดต่อ", "สอบถามบริการนี้", "Ask about this service", { max: 60 }),
    related: text("หัวข้อบริการอื่น", "บริการอื่นในกลุ่มเดียวกัน", "More services in this group", { max: 80 }),
    groupTitle: text("คำนำหน้าชื่อกลุ่ม (หน้ากลุ่มบริการ)", "กลุ่มบริการ:", "Service group:", { max: 40 }),
    scopeTitle: text("หัวข้อขอบเขตงาน (หน้าบริการหลัก)", "ขอบเขตงาน", "Scope of Work", { max: 60 }),
    others: text("หัวข้อบริการอื่น (หน้าบริการหลัก)", "บริการอื่นของเรา", "Our Other Services", { max: 80 }),
  }),
} satisfies Fields;

// ───────── ผลงาน (หน้ารายการ + หน้ารายละเอียด) ─────────
export const portfolioPage = {
  seo: group("SEO", {
    title: text("ชื่อหน้า", "ผลงานของเรา | Absolute Design and Service", "Our Work | Absolute Design and Service"),
    description: textarea(
      "คำอธิบาย",
      "ตัวอย่างงานซ่อมและปรับปรุงเครื่องจักร ระบบควบคุม และอุปกรณ์ CNC Machine Tools",
      "Examples of machine repairs and upgrades, control systems and CNC Machine Tools component repairs",
      { max: 300, rows: 3 }
    ),
  }),
  hero: group("ส่วนเปิด", {
    title: text("หัวข้อ", "ผลงานของเรา", "Our Work", { max: 80 }),
    text: text(
      "คำอธิบาย",
      "ตัวอย่างงานซ่อมและปรับปรุงเครื่องจักร ระบบควบคุม และอุปกรณ์ CNC Machine Tools",
      "Examples of machine repairs and upgrades, control systems and CNC Machine Tools component repairs",
      { max: 300 }
    ),
    collage: list(
      "รูปพื้นหลัง (ตาราง 6 × 4)",
      "รูป",
      { src: image("รูป", "") },
      [
        "/site/img/services-8e94c0c136.jpg",
        "/site/img/portfolio-6e090d847b.jpg",
        "/site/img/about-16aac3bb71.jpg",
        "/site/img/services-fd5bddb48e.jpg",
        "/site/img/services-d5c8f693c1.jpg",
        "/site/img/portfolio-6d040799a5.jpg",
        "/site/img/portfolio-f19c0fc0e4.jpg",
        "/site/img/portfolio-ca79495fad.jpg",
        "/site/img/portfolio-328080ec41.jpg",
        "/site/img/portfolio-8394a8cfee.jpg",
        "/site/img/portfolio-0e172b94ec.jpg",
        "/site/img/portfolio-bfaeb2bb40.jpg",
        "/site/img/services-7cc00db3b3.jpg",
        "/site/img/portfolio-29aa2bb75c.jpg",
        "/site/img/services-bc6ceb3e17.jpg",
        "/site/img/portfolio-2355ad1b38.jpg",
        "/site/img/services-83bd7962c7.jpg",
        "/site/img/portfolio-17d27d7e50.jpg",
        "/site/img/portfolio-9427406023.jpg",
        "/site/home-hero.jpg",
        "/site/img/portfolio-d07345e528.jpg",
        "/site/img/portfolio-02e6baf6a0.jpg",
        "/site/img/portfolio-8a4f97754d.jpg",
        "/site/img/portfolio-4185dc3310.jpg",
      ].map((src) => ({ src })),
      { max: 24 }
    ),
  }),
  // ปุ่มหมวด 6 ปุ่มใต้แกลเลอรี (Demo V148) — key ใหม่ (cat*) เพื่อไม่ใช้ชื่อหมวดเดิมที่เคยบันทึกไว้ เช่น "Component Repairs"
  list: group("รายการผลงาน (แกลเลอรี + ปุ่มหมวด)", {
    catAll: text("ปุ่ม งานทั้งหมด", "งานทั้งหมด", "All Work", { max: 60 }),
    catOnsite: text("ปุ่ม งานบริการหน้างาน", "งานบริการหน้างาน", "On-site Services", { max: 60 }),
    catMechanical: text("ปุ่ม งานเครื่องกล", "งานเครื่องกล", "Mechanical Work", { max: 60 }),
    catUpgrade: text("ปุ่ม งานปรับปรุงและอัปเกรด", "งานปรับปรุงและอัปเกรด", "Upgrades & Retrofits", { max: 60 }),
    catRepair: text("ปุ่ม งานซ่อมอุปกรณ์", "งานซ่อมอุปกรณ์", "Equipment Repair", { max: 60 }),
    catInspection: text("ปุ่ม งานตรวจเช็กและทดสอบ", "งานตรวจเช็กและทดสอบ", "Inspection and Testing", { max: 60 }),
    catTraining: text("ชื่อหมวด งานอบรม (หน้ารายละเอียด — ไม่มีปุ่มกรอง)", "งานอบรม", "Training", { max: 60 }),
    chooseCategory: text("คำอธิบายกลุ่มปุ่มหมวด", "เลือกหมวดผลงาน", "Choose work category", { max: 60 }),
    galleryLabel: text("คำอธิบายแกลเลอรี (โปรแกรมอ่านหน้าจอ)", "ผลงานแนะนำ", "Featured projects", { max: 60 }),
    viewWork: text("คำอธิบายลิงก์รูป (ต่อด้วยชื่องาน)", "ดูผลงาน", "View project:", { max: 40 }),
    empty: text("เมื่อไม่มีผลงาน", "ยังไม่มีผลงานในหมวดนี้", "No work in this category yet"),
    previous: text("ปุ่ม < (โปรแกรมอ่านหน้าจอ)", "ผลงานก่อนหน้า", "Previous projects", { max: 40 }),
    next: text("ปุ่ม > (โปรแกรมอ่านหน้าจอ)", "ผลงานถัดไป", "Next projects", { max: 40 }),
    pauseVideos: text("ปุ่มหยุดคลิปอัตโนมัติ", "หยุดคลิปอัตโนมัติ", "Pause automatic playback", { max: 60 }),
    playVideos: text("ปุ่มเล่นคลิปอัตโนมัติ", "เล่นคลิปอัตโนมัติ", "Play videos automatically", { max: 60 }),
  }),
  detail: group("หน้ารายละเอียดผลงาน", {
    back: text("ลิงก์กลับ", "← กลับไปดูผลงานทั้งหมด", "← Back to All Work", { max: 80 }),
    before: text("ป้าย ก่อน", "ก่อนปรับปรุง", "Before", { max: 40 }),
    after: text("ป้าย หลัง", "หลังปรับปรุง", "After", { max: 40 }),
    compare: text("ปุ่มเทียบก่อน–หลัง", "ก่อน–หลัง", "Before–After", { max: 40 }),
    drag: text("คำอธิบายแถบเลื่อน", "ลากแถบเพื่อดูภาพก่อนและหลัง", "Drag the slider to compare before and after"),
    selectPhoto: text("คำอธิบายปุ่มรูป ({n} = ลำดับ)", "เลือกรูป {n}", "Select photo {n}", { max: 60 }),
    details: text("หัวข้อรายละเอียด", "รายละเอียดงาน", "Work Details", { max: 60 }),
    outcome: text("หัวข้อผลการดำเนินงาน", "ผลการดำเนินงาน", "Outcome", { max: 60 }),
    info: text("หัวข้อข้อมูลผลงาน", "ข้อมูลผลงาน", "Work Information", { max: 60 }),
    category: text("หัวข้อหมวดงาน", "หมวดงาน", "Category", { max: 60 }),
    machine: text("หัวข้อเครื่องจักร / อุปกรณ์", "เครื่องจักร / อุปกรณ์", "Machine / Component", { max: 60 }),
    contactTitle: text("หัวข้อกล่องติดต่อ", "สอบถามงานซ่อมและปรับปรุงระบบ", "Repair and Upgrade Enquiries"),
    contactText: textarea(
      "คำอธิบายกล่องติดต่อ",
      "ติดต่อทีมงานเพื่อปรึกษาแนวทาง ประเมินขอบเขตงาน และขอใบเสนอราคา",
      "Contact our team to discuss the work and request a quotation.",
      { max: 400, rows: 2 }
    ),
    contactButton: text("ปุ่มกล่องติดต่อ", "ปรึกษาทีมงาน ↗", "Talk to Our Team ↗", { max: 60 }),
  }),
} satisfies Fields;

// ───────── ติดต่อเรา ─────────
export const contactPage = {
  seo: group("SEO", {
    title: text("ชื่อหน้า", "ติดต่อเรา | Absolute Design and Service (สอบถามและขอใบเสนอราคา)", "Contact Us | Absolute Design and Service Co., Ltd."),
    description: textarea(
      "คำอธิบาย",
      "ติดต่อทีมงานวิศวกรเพื่อประเมินราคาซ่อมบำรุงเครื่องจักร CNC Machine Tools ระบบเมคคาทรอนิกส์ อะไหล่ หรือขอรายละเอียดข้อมูลเพิ่มเติม",
      "CNC Machine Tools service enquiries, spare parts and quotations.",
      { max: 300, rows: 3 }
    ),
  }),
  hero: group("ส่วนเปิด", {
    title: text("หัวข้อ", "ติดต่อเรา", "Contact Us", { max: 80 }),
    text: text("คำอธิบาย", "ปรึกษางานเครื่องจักร CNC Machine Tools สอบถามอะไหล่ และขอใบเสนอราคา", "CNC Machine Tools service enquiries, spare parts and quotations.", { max: 300 }),
  }),
  info: group("ข้อมูลบริษัท", {
    contactPersonLabel: text("คำว่า ชื่อผู้ติดต่อ", "ชื่อผู้ติดต่อ:", "Contact Person:", { max: 60 }),
    contactPerson: text("ชื่อผู้ติดต่อ", "บรรณวรรษ รุจจนมงคล", "Bannawat Rujjanamongkol", { max: 120 }),
    taxIdLabel: text("คำว่า เลขประจำตัวผู้เสียภาษี", "เลขประจำตัวผู้เสียภาษี:", "Tax ID:", { max: 60 }),
    mapLink: text("ลิงก์เปิดแผนที่", "เปิดหมุดบริษัทบน Google Maps", "Open Our Location on Google Maps", { max: 80 }),
    mapUrl: text("ลิงก์ Google Maps (ใช้ร่วมกันทั้ง 2 ภาษา ใส่เฉพาะช่องไทย)", "https://maps.app.goo.gl/vgQw6Zth2oWsrakZ7", "", { max: 500 }),
    hours: text("เวลาติดต่อ", "ติดต่อได้ทุกวัน 08:30–17:30 น.", "Contact us daily, 08:30–17:30 (Thailand time)"),
    appointment: text(
      "หมายเหตุการนัดหมาย",
      "งานนอกเวลาหรือบริการหน้างาน กรุณานัดหมายล่วงหน้า",
      "Please arrange an appointment in advance for out-of-hours or on-site service."
    ),
  }),
  form: group("แบบฟอร์มสอบถาม", {
    title: text("หัวข้อ", "สอบถามข้อมูลและขอใบเสนอราคา", "Enquiries and Quotations"),
    text: textarea(
      "คำอธิบาย",
      "แจ้งรายละเอียดงาน พร้อมรูปหรือวิดีโอประกอบ เพื่อให้ทีมงานประเมินเบื้องต้น",
      "Share job details with photos or videos for an initial assessment.",
      { max: 400, rows: 2 }
    ),
    name: text("ช่องชื่อ", "ชื่อผู้ติดต่อ / บริษัท", "Your Name / Company", { max: 80 }),
    phone: text("ช่องเบอร์โทร", "เบอร์โทรติดต่อ", "Phone Number", { max: 80 }),
    topic: text("ช่องเรื่อง", "เรื่องที่ต้องการสอบถาม", "Enquiry Type", { max: 80 }),
    topicPlaceholder: text("ตัวเลือกแรกของช่องเรื่อง", "เลือกเรื่องที่ต้องการสอบถาม", "Choose an enquiry type", { max: 80 }),
    topics: textarea(
      "ตัวเลือกเรื่อง (1 บรรทัด = 1 ตัวเลือก)",
      "งานเครื่องกล\nงานไฟฟ้า–ระบบควบคุม\nซ่อมอุปกรณ์และมอเตอร์\nสินค้าและอะไหล่\nอื่น ๆ",
      "Mechanical Services\nElectrical and Control Systems\nComponent and Motor Repairs\nProducts and Spare Parts\nOther",
      { max: 1000, rows: 5 }
    ),
    message: text("ช่องรายละเอียด", "รายละเอียดงาน", "Enquiry Details", { max: 80 }),
    files: text("ช่องแนบไฟล์", "แนบรูปหรือวิดีโอ", "Attach Photos or Videos", { max: 80 }),
    filesHint: text("คำอธิบายไฟล์", "รูปเครื่อง ป้ายรุ่น หรือวิดีโอแสดงอาการเสีย", "Machine and nameplate photos, or videos showing the fault."),
    filesLimit: text(
      "ข้อจำกัดไฟล์",
      "JPG, PNG, WebP, MP4, WebM, MOV · สูงสุด 6 ไฟล์ · ไม่เกิน 10 MB ต่อไฟล์ และรวมไม่เกิน 13 MB",
      "JPG, PNG, WebP, MP4, WebM, MOV · Up to 6 files · 10 MB per file, 13 MB total",
      { max: 300 }
    ),
    largeFiles: text("หมายเหตุไฟล์ใหญ่", "ไฟล์ขนาดใหญ่สามารถส่งเพิ่มเติมทาง LINE หรืออีเมลได้", "For larger files, contact us via LINE or email."),
    submit: text("ปุ่มส่ง", "ส่งข้อมูล", "Send Enquiry", { max: 60 }),
    sending: text("ระหว่างส่ง", "กำลังส่ง...", "Sending...", { max: 60 }),
    success: text("ส่งสำเร็จ", "ส่งข้อความเรียบร้อยแล้ว ทีมงานจะติดต่อกลับโดยเร็วที่สุด", "Your message has been sent. Our team will contact you shortly.", { max: 300 }),
    error: text("ส่งไม่สำเร็จ", "ไม่สามารถส่งข้อมูลได้ กรุณาลองใหม่หรือติดต่อทางโทรศัพท์", "Unable to send your message. Please try again or contact us by phone.", { max: 300 }),
    remove: text("ปุ่มเอาไฟล์ออก", "เอาออก", "Remove", { max: 30 }),
    servicePrefix: text("ข้อความเริ่มต้นเมื่อกดสอบถามจากหน้าบริการ (ตามด้วยชื่อ/รหัสบริการ)", "สอบถามบริการ:", "Service enquiry:", { max: 80 }),
    productPrefix: text("ข้อความเริ่มต้นเมื่อกดสอบถามจากหน้าสินค้า (ตามด้วย Part No.)", "สอบถามสินค้า Part No.:", "Product enquiry, Part No.:", { max: 80 }),
    fileError: text("ไฟล์ไม่รองรับหรือเกินกำหนด", "ไฟล์ไม่รองรับหรือเกินจำนวน/ขนาดที่กำหนด", "Unsupported file or file limit exceeded", { max: 200 }),
  }),
  location: group("ที่ตั้งบริษัท", {
    title: text("หัวข้อ", "ที่ตั้งบริษัท", "Our Location", { max: 80 }),
    mapEmbed: textarea(
      "ลิงก์แผนที่สำหรับฝัง (src ของ iframe จาก Google Maps > แชร์ > ฝังแผนที่, ใส่เฉพาะช่องไทย)",
      "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3170.3182683322284!2d100.70865232580732!3d13.997574268902941!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x311d79004d79857b%3A0xf4555e006c07c47b!2sAbsolute%20Design%20and%20Service!5e1!3m2!1sth!2sth!4v1791805787830!5m2!1sth!2sth",
      "",
      { max: 1500, rows: 3 }
    ),
    mapTitle: text("คำอธิบายแผนที่", "แผนที่บริษัท Absolute Design and Service", "Absolute Design and Service Location"),
    button: text("ปุ่มเปิดแผนที่", "เปิด Google Maps / ดูเส้นทาง", "Open Google Maps / Directions", { max: 80 }),
  }),
} satisfies Fields;

// ───────── สินค้า ─────────
// รายการสินค้าจัดการที่ หลังบ้าน > สินค้า (ข้อความหน้านี้ = ส่วนหัว ตัวกรอง และหน้าต่างรายละเอียด)
export const productsPage = {
  seo: group("SEO", {
    title: text(
      "ชื่อหน้า",
      "จำหน่ายอะไหล่เครื่องจักร CNC Machine Tools มือสองและปรับสภาพ | บริษัท แอ็บโซลูท ดีไซน์ แอนด์ เซอร์วิส จำกัด",
      "CNC Machine Tools Parts and Equipment | Absolute Design and Service"
    ),
    description: textarea(
      "คำอธิบาย",
      "จำหน่ายอะไหล่เครื่องจักร CNC Machine Tools อุปกรณ์ไฟฟ้า–อิเล็กทรอนิกส์ และชิ้นส่วนเครื่องกล",
      "CNC Machine Tools spare parts, electrical and electronic equipment, and mechanical components.",
      { max: 300, rows: 3 }
    ),
  }),
  hero: group("ส่วนเปิด", {
    image: image("ภาพพื้นหลัง", "/site/img/products-cover-v148.webp"), // ปกเต็มแนวกว้าง Demo V148 (product-cover-source.webp)
    title: text("หัวข้อ", "สินค้าและอะไหล่เครื่องจักร", "Products and Machine Spare Parts", { max: 80 }),
    text: textarea(
      "คำอธิบาย (1 บรรทัด = 1 บรรทัดบนเว็บ)",
      "จำหน่ายอะไหล่เครื่องจักร CNC Machine Tools อุปกรณ์ไฟฟ้า–อิเล็กทรอนิกส์ และชิ้นส่วนเครื่องกล",
      "CNC Machine Tools spare parts, electrical and electronic equipment, and mechanical components",
      { max: 400, rows: 2 }
    ),
    notice: text("ข้อความแจ้งใต้ส่วนเปิด", "กรุณาสอบถามราคา สถานะสินค้า และเงื่อนไขก่อนสั่งซื้อ", "Please enquire about prices, availability and terms before ordering.", { max: 300 }),
  }),
  filter: group("ตัวกรองสินค้า", {
    title: text("หัวข้อ", "ตัวกรองสินค้า", "Product Filter", { max: 60 }),
    reset: text("ปุ่มล้างตัวกรอง", "ล้างตัวกรอง", "Clear Filter", { max: 40 }),
    search: text("ช่องค้นหา", "ค้นหาสินค้า", "Search", { max: 60 }),
    searchPlaceholder: text("ข้อความในช่องค้นหา", "ค้นหาด้วยชื่อรุ่น หรือ Part No.", "Search by model or Part No.", { max: 80 }),
    category: text("หัวข้อหมวดหมู่", "หมวดหมู่", "Category", { max: 40 }),
    brand: text("หัวข้อแบรนด์", "แบรนด์", "Brand", { max: 40 }),
    condition: text("หัวข้อสภาพสินค้า", "สภาพสินค้า", "Condition", { max: 40 }),
    all: text("ตัวเลือกทั้งหมด", "ทั้งหมด", "All", { max: 30 }),
    found: text("คำต่อท้ายจำนวนที่พบ", "รายการที่พบ", "Products found", { max: 40 }),
    empty: text("เมื่อไม่พบสินค้า", "ไม่พบสินค้าที่ตรงกับเงื่อนไขการค้นหา", "No products matched your criteria", { max: 200 }),
  }),
  labels: group("ป้ายสถานะและสภาพสินค้า", {
    newCondition: text("สภาพ: ของใหม่", "ของใหม่ (New)", "New", { max: 60 }),
    usedCondition: text("สภาพ: มือสอง/ปรับสภาพ", "มือสอง / ปรับสภาพ (Refurbished)", "Used / Refurbished", { max: 60 }),
    inStock: text("สถานะ: พร้อมจำหน่าย", "พร้อมจำหน่าย", "In Stock", { max: 60 }),
    enquire: text("สถานะ: สอบถามสถานะ", "สอบถามสถานะสินค้า", "Enquire About Availability", { max: 60 }),
    outOfStock: text("สถานะ: สินค้าหมด", "สินค้าหมด", "Out of Stock", { max: 60 }),
    noCategory: text("ชื่อหมวดเมื่อสินค้าไม่มีกลุ่ม", "อื่น ๆ", "Other", { max: 60 }),
  }),
  card: group("การ์ดสินค้า", {
    details: text("ลิงก์รายละเอียด", "รายละเอียดสินค้า", "View product details", { max: 60 }),
  }),
  dialog: group("หน้าต่างรายละเอียดสินค้า", {
    close: text("ปุ่มปิด (สำหรับโปรแกรมอ่านหน้าจอ)", "ปิดรายละเอียดสินค้า", "Close product details", { max: 60 }),
    photo: text("ปุ่มดูรูป (ตามด้วยเลข)", "ดูรูปสินค้า", "View product photo", { max: 60 }),
    quantity: text("หัวข้อจำนวน", "จำนวนพร้อมจำหน่าย", "Available Quantity", { max: 60 }),
    unit: text("หน่วย", "ชิ้น", "units", { max: 20 }),
    quantityUnknown: text("เมื่อไม่แสดงจำนวน", "สอบถามจำนวนกับทีมงาน", "Contact our team for availability", { max: 80 }),
    partNo: text("หัวข้อ Part No.", "Part No.", "Part No.", { max: 40 }),
    condition: text("หัวข้อสภาพ", "สภาพ / Condition", "Condition", { max: 40 }),
    warranty: text("หัวข้อประกัน", "ประกัน / Warranty", "Warranty", { max: 40 }),
    warrantyMonths: text("รูปแบบประกัน ({n} = จำนวนเดือน, {by} = ผู้รับประกัน)", "{n} เดือน โดย {by}", "{n} months by {by}", { max: 80 }),
    price: text("หัวข้อราคา", "ราคา / Price", "Price", { max: 40 }),
    currency: text("หน่วยเงิน", "บาท", "THB", { max: 20 }),
    priceUnknown: text("เมื่อไม่แสดงราคา", "ติดต่อสอบถามราคา", "Enquire for price", { max: 60 }),
    year: text("หัวข้อปีผลิต", "ปีผลิต / Manufacture Year", "Manufacture Year", { max: 60 }),
    terms: text("หัวข้อเงื่อนไขการรับประกัน", "เงื่อนไขการรับประกัน", "Warranty Terms", { max: 60 }),
    contact: text("ปุ่มสอบถาม", "สอบถามสินค้า", "Contact about this product", { max: 60 }),
    openPage: text("ลิงก์เปิดหน้าสินค้า", "เปิดหน้าสินค้านี้ ↗", "Open product page ↗", { max: 60 }),
  }),
  page: group("หน้าสินค้าแต่ละชิ้น (/products/<slug>) และหน้าหมวดหมู่", {
    back: text("ลิงก์กลับ", "← สินค้าทั้งหมด", "← All Products", { max: 60 }),
    related: text("หัวข้อสินค้าอื่น", "สินค้าอื่นในหมวดเดียวกัน", "More in this category", { max: 80 }),
    categoryTitle: text("คำนำหน้าชื่อหมวด (หน้าหมวดหมู่)", "หมวดหมู่:", "Category:", { max: 40 }),
  }),
} satisfies Fields;

// ───────── บทความและข่าวสาร ─────────
// เนื้อหาจัดการที่ หลังบ้าน > เนื้อหา (แสดงเฉพาะสถานะ "เผยแพร่")
export const newsPage = {
  seo: group("SEO", {
    title: text("ชื่อหน้า", "บทความและข่าวสาร | Absolute Design and Service", "News & Articles | Absolute Design and Service"),
    description: textarea(
      "คำอธิบาย",
      "ข่าวสาร บทความ และความรู้เกี่ยวกับเครื่องจักร CNC จาก Absolute Design and Service",
      "News, articles and CNC machine know-how from Absolute Design and Service.",
      { max: 300, rows: 3 }
    ),
  }),
  hero: group("ส่วนเปิด", {
    image: image("ภาพพื้นหลัง", "/site/img/services-8e94c0c136.jpg"),
    title: text("หัวข้อ", "บทความและข่าวสาร", "News & Articles", { max: 80 }),
    text: text("คำอธิบาย", "อัปเดตข่าวสาร ผลงาน และความรู้เกี่ยวกับเครื่องจักร CNC", "Updates, projects and CNC machine know-how", { max: 300 }),
  }),
  list: group("รายการบทความ", {
    all: text("ปุ่มทั้งหมด", "ทั้งหมด", "All", { max: 30 }),
    readMore: text("ลิงก์อ่านต่อ", "อ่านต่อ ↗", "Read more ↗", { max: 40 }),
    empty: text("เมื่อไม่มีบทความ", "ยังไม่มีบทความในหมวดนี้", "No articles in this category yet", { max: 120 }),
    categoryTitle: text("คำนำหน้าชื่อหมวด (หน้าหมวดหมู่)", "หมวดหมู่:", "Category:", { max: 40 }),
  }),
  article: group("หน้าบทความ (/news/<slug>)", {
    back: text("ลิงก์กลับ", "← บทความทั้งหมด", "← All Articles", { max: 60 }),
    published: text("คำนำหน้าวันที่", "เผยแพร่เมื่อ", "Published", { max: 40 }),
    related: text("หัวข้อบทความอื่น", "บทความอื่น", "More articles", { max: 80 }),
    contactTitle: text("หัวข้อกล่องติดต่อ", "ต้องการปรึกษาเพิ่มเติม?", "Need more advice?", { max: 80 }),
    contactButton: text("ปุ่มติดต่อ", "ติดต่อทีมงาน", "Contact Our Team", { max: 60 }),
  }),
} satisfies Fields;

export const SITE_PAGES = {
  home: { label: "หน้าแรก", path: "", fields: homePage },
  about: { label: "เกี่ยวกับเรา", path: "/about", fields: aboutPage },
  services: { label: "บริการ", path: "/services", fields: servicesPage },
  products: { label: "สินค้า", path: "/products", fields: productsPage },
  portfolio: { label: "ผลงาน", path: "/portfolio", fields: portfolioPage },
  news: { label: "บทความและข่าวสาร", path: "/news", fields: newsPage },
  contact: { label: "ติดต่อเรา", path: "/contact", fields: contactPage },
  layout: { label: "ส่วนหัวและส่วนท้าย", path: "", fields: layoutPage },
} as const;

export type PageKey = keyof typeof SITE_PAGES;
export const PAGE_KEYS = Object.keys(SITE_PAGES) as PageKey[];
export const isPageKey = (v: unknown): v is PageKey => typeof v === "string" && v in SITE_PAGES;
