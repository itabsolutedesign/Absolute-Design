import { Suspense } from "react";
import { canViewControl } from "@/lib/control/session";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getWhtDocument, thDate } from "@/lib/control/queries";
import { getCompany } from "@/lib/site/queries";
import { contactInfo } from "@/lib/site/dictionary";
import { fmt } from "@/components/control/ui";
import { bahtText } from "@/lib/control/baht-text";
import { WHT_FORMS } from "@/lib/control/forms";

// หนังสือรับรองการหักภาษี ณ ที่จ่าย ตามมาตรา 50 ทวิ — พิมพ์ 2 ฉบับ (ฉบับที่ 1 แนบแบบแสดงรายการ / ฉบับที่ 2 เก็บเป็นหลักฐาน)
// จัดรูปแบบตามหัวข้อของแบบฟอร์มกรมสรรพากร (ไม่ใช่แบบฟอร์มทางการ) — ตรวจกับนักบัญชีก่อนใช้งานจริง

const COPIES = [
  "ฉบับที่ 1 (สำหรับผู้ถูกหักภาษี ณ ที่จ่าย ใช้แนบพร้อมกับแบบแสดงรายการภาษี)",
  "ฉบับที่ 2 (สำหรับผู้ถูกหักภาษี ณ ที่จ่าย เก็บไว้เป็นหลักฐาน)",
];
const box = (on: boolean) => (on ? "☑" : "☐");
const cell: React.CSSProperties = { border: "1px solid #9bb9ba", padding: "6px 8px", verticalAlign: "top" };

async function PrintWhtContent({ params }: { params: Promise<{ id: string }> }) {
  await connection(); // อ่านข้อมูลจริงทุกครั้ง (Next 16 cacheComponents)
  if (!(await canViewControl())) return null; // ไม่มีสิทธิ์ → ไม่ดึงข้อมูล (layout แสดงข้อความแจ้ง)
  const { id } = await params;
  const [d, company] = await Promise.all([getWhtDocument(id), getCompany("th")]);
  if (!d) notFound();
  const payer = contactInfo("th", company);
  const cancelled = d.status === "CANCELLED";

  return (
    <>
      <title>{`${d.number} หนังสือรับรอง 50 ทวิ`}</title>
      <p className="no-print small muted" style={{ marginTop: 0 }}>
        จัดรูปแบบตามหัวข้อของหนังสือรับรอง 50 ทวิ จาก Company Control · ตรวจข้อมูลกับนักบัญชีก่อนส่งให้ผู้ถูกหัก
      </p>
      {COPIES.map((copy, ci) => (
        <section key={copy} style={{ position: "relative", breakAfter: ci < COPIES.length - 1 ? "page" : undefined, marginBottom: ci < COPIES.length - 1 ? 40 : 0, lineHeight: 1.6 }}>
          {cancelled && (
            <div aria-hidden style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none", fontSize: 96, fontWeight: 700, color: "rgba(179,38,30,.15)", transform: "rotate(-20deg)" }}>
              ยกเลิก
            </div>
          )}
          <div style={{ fontSize: 11, color: "#53696b" }}>{copy}</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", margin: "6px 0 10px" }}>
            <div style={{ textAlign: "center", flex: 1 }}>
              <div style={{ fontSize: 18, fontWeight: 700 }}>หนังสือรับรองการหักภาษี ณ ที่จ่าย</div>
              <div>ตามมาตรา 50 ทวิ แห่งประมวลรัษฎากร</div>
            </div>
            <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
              <div>เล่มที่ —</div>
              <div>เลขที่ <b>{d.number}</b></div>
            </div>
          </div>

          <div className="pbox">
            <b>ผู้มีหน้าที่หักภาษี ณ ที่จ่าย</b>
            <div>ชื่อ {payer.name}</div>
            <div>เลขประจำตัวผู้เสียภาษีอากร {payer.taxId}</div>
            <div>ที่อยู่ {payer.address}</div>
          </div>
          <div className="pbox">
            <b>ผู้ถูกหักภาษี ณ ที่จ่าย</b>
            <div>ชื่อ {d.payee.name}</div>
            <div>เลขประจำตัวผู้เสียภาษีอากร {d.payee.taxId || "—"}</div>
            <div style={{ whiteSpace: "pre-line" }}>ที่อยู่ {d.payee.address || "—"}</div>
          </div>

          <div style={{ margin: "0 0 10px" }}>
            <b>ลำดับที่ในแบบ</b>{" "}
            {WHT_FORMS.map((f) => (
              <span key={f} style={{ marginRight: 14, whiteSpace: "nowrap" }}>
                {box(d.form === f)} {f}
              </span>
            ))}
          </div>

          <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 10 }}>
            <thead>
              <tr style={{ background: "#e2f2f1" }}>
                <th style={cell}>ประเภทเงินได้พึงประเมินที่จ่าย</th>
                <th style={{ ...cell, width: 120 }}>วัน เดือน หรือปีภาษี ที่จ่าย</th>
                <th style={{ ...cell, width: 120, textAlign: "right" }}>จำนวนเงินที่จ่าย</th>
                <th style={{ ...cell, width: 120, textAlign: "right" }}>ภาษีที่หักและนำส่งไว้</th>
              </tr>
            </thead>
            <tbody>
              {d.lines.map((l, i) => (
                <tr key={i}>
                  <td style={cell}>
                    {l.incomeType}
                    <span style={{ color: "#53696b" }}> (อัตรา {l.rate}%)</span>
                  </td>
                  <td style={cell}>{thDate(d.date)}</td>
                  <td style={{ ...cell, textAlign: "right" }}>{fmt(l.amount)}</td>
                  <td style={{ ...cell, textAlign: "right" }}>{fmt(l.tax)}</td>
                </tr>
              ))}
              <tr>
                <th style={{ ...cell, textAlign: "right" }} colSpan={2}>รวมเงินที่จ่ายและภาษีที่หักนำส่ง</th>
                <th style={{ ...cell, textAlign: "right" }}>{fmt(d.amount)}</th>
                <th style={{ ...cell, textAlign: "right" }}>{fmt(d.tax)}</th>
              </tr>
              <tr>
                <td style={cell} colSpan={4}>
                  รวมเงินภาษีที่หักนำส่ง (ตัวอักษร) <b>({bahtText(d.tax)})</b>
                </td>
              </tr>
            </tbody>
          </table>

          <div style={{ marginBottom: 10 }}>
            <b>ผู้จ่ายเงิน</b>{" "}
            <span style={{ marginRight: 14 }}>{box(true)} (1) หัก ณ ที่จ่าย</span>
            <span style={{ marginRight: 14 }}>{box(false)} (2) ออกให้ตลอดไป</span>
            <span style={{ marginRight: 14 }}>{box(false)} (3) ออกให้ครั้งเดียว</span>
            <span>{box(false)} (4) อื่น ๆ</span>
          </div>
          {(d.refs || d.note) && (
            <div className="small muted" style={{ marginBottom: 10, whiteSpace: "pre-line" }}>
              {d.refs && `อ้างอิง ${d.refs}`}
              {d.refs && d.note && "\n"}
              {d.note}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", gap: 24, border: "1px solid #9bb9ba", padding: "12px 14px" }}>
            <div style={{ flex: 1, fontSize: 12 }}>
              คำเตือน ผู้มีหน้าที่ออกหนังสือรับรองการหักภาษี ณ ที่จ่าย ฝ่าฝืนไม่ปฏิบัติตามมาตรา 50 ทวิ แห่งประมวลรัษฎากร ต้องรับโทษทางอาญาตามมาตรา 35 แห่งประมวลรัษฎากร
            </div>
            <div style={{ flex: 1.2, textAlign: "center" }}>
              <div>ขอรับรองว่าข้อความและตัวเลขดังกล่าวข้างต้นถูกต้องตรงกับความจริงทุกประการ</div>
              <div style={{ marginTop: 36 }}>ลงชื่อ ........................................................ ผู้จ่ายเงิน</div>
              <div>{thDate(d.date)}</div>
              <div className="small muted">(วัน เดือน ปี ที่ออกหนังสือรับรองฯ)</div>
            </div>
          </div>
        </section>
      ))}
    </>
  );
}

// เนื้อหาหน้าอยู่ใน <Suspense> ของหน้าเอง (Next 16: อ่าน session/ข้อมูลภายใน Suspense → เปลี่ยนหน้าได้ทันที)
export default function PrintWht(props: Parameters<typeof PrintWhtContent>[0]) {
  return (
    <Suspense fallback={<p className="muted" style={{ padding: 24 }}>กำลังโหลด...</p>}>
      <PrintWhtContent {...props} />
    </Suspense>
  );
}
