import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/admin-auth";
import { controlApiDenied, controlUser } from "@/lib/control/session";
import { archivePrintPdf } from "@/lib/control/print-archive";
import { publicError } from "@/lib/control/errors";

// POST /api/control-company/print-pdf  { kind: "quotations" | "services" | "wht", id }
// สร้าง PDF จากหน้าพิมพ์ แล้วบันทึกลง SharePoint — หน้าพิมพ์เรียกทุกครั้งที่สั่งพิมพ์ / บันทึก PDF
// เขียนไฟล์ลงคลังเอกสาร → ต้องมีสิทธิ์ "เพิ่ม" ในระบบควบคุมบริษัท (ผู้มีสิทธิ์ดูอย่างเดียวยังพิมพ์จากเบราว์เซอร์ได้ แต่ไม่บันทึกลงคลัง)
export const maxDuration = 60; // Chromium บน Vercel เปิดครั้งแรก (cold start) ใช้เวลาหลายวินาที

export async function POST(req: NextRequest) {
  const denied = await controlApiDenied("create");
  if (denied) return denied;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return Response.json({ ok: false, message: "Unauthorized" }, { status: 401 });

  const me = await controlUser("create");
  if (!me) return Response.json({ ok: false, message: "Forbidden" }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { kind?: unknown; id?: unknown };
  try {
    const saved = await archivePrintPdf(String(body.kind ?? ""), String(body.id ?? ""), token, me.id, me.email, req.nextUrl.origin);
    return Response.json({ ok: true, ...saved });
  } catch (e) {
    // ข้อความภายใน (Graph / Chrome) ไม่ส่งกลับ — ได้ข้อความทั่วไป + รหัสอ้างอิง
    const p = publicError("print-pdf", e);
    return Response.json({ ok: false, message: p.message, ...(p.ref ? { ref: p.ref } : {}) }, { status: p.status });
  }
}
