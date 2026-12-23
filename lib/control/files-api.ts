import { NextResponse } from "next/server";
import { publicError } from "@/lib/control/errors";

/** error ของ API จัดการไฟล์ (/api/admin/files/*) → { message } รูปแบบเดียวกับ API หลังบ้านอื่น */
export function filesFail(scope: string, e: unknown) {
  const p = publicError(`files.${scope}`, e);
  return NextResponse.json({ message: p.message }, { status: p.status });
}
