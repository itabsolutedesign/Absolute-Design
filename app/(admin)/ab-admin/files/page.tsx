import { Suspense } from "react";
import { adminFont as plex } from "@/components/admin/font";
import FileManager from "@/components/admin/FileManager";

export const metadata = { title: "จัดการไฟล์" };

// File Manager — ไฟล์ใน SharePoint / OneDrive ใต้ Root path ของระบบ (ตั้งค่าที่ ตั้งค่าระบบ › ตั้งค่า Key ต่างๆ / ตั้งค่าการจัดเก็บข้อมูล)
// สิทธิ์ใช้ของ "ระบบควบคุมบริษัท" และตรวจที่ API ทุกคำสั่ง (/api/admin/files/*)
export default function FilesPage() {
  return (
    <main className={`${plex.className} min-h-dvh bg-[#eef5f5] text-[#10292b]`}>
      <div className="mx-auto max-w-6xl px-5 pb-16 pt-10 md:px-8">
        <header>
          <h1 className="text-3xl font-semibold">จัดการไฟล์</h1>
          <p className="mt-2 text-[#53696b]">
            ไฟล์ใน SharePoint / OneDrive ของบริษัท เฉพาะในโฟลเดอร์ Root path ของระบบ — อัปโหลด ดาวน์โหลด สร้างโฟลเดอร์ เปลี่ยนชื่อ และลบ
          </p>
        </header>
        {/* useSearchParams (?folder=) ต้องอยู่ใน Suspense */}
        <Suspense fallback={<p className="mt-8 text-sm text-[#53696b]">กำลังโหลด...</p>}>
          <FileManager />
        </Suspense>
      </div>
    </main>
  );
}
