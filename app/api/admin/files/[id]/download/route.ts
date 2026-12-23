import { NextRequest } from "next/server";
import { adminApi } from "@/lib/admin-api";
import { downloadManaged } from "@/lib/control/graph";
import { filesFail as fail } from "@/lib/control/files-api";

// GET /api/admin/files/{id}/download → stream ไฟล์จาก SharePoint ผ่าน server (เฉพาะไฟล์ใต้ Root path)
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await adminApi("control", "view");
  if (g.denied) return g.denied;
  const { id } = await params;
  try {
    const { res, name } = await downloadManaged(id);
    return new Response(res.body, {
      headers: {
        "Content-Type": res.headers.get("content-type") ?? "application/octet-stream",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    return fail("download", e);
  }
}
