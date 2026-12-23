import { Suspense } from "react";
import { canViewControl } from "@/lib/control/session";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ACCOUNTS, JOURNAL_BOOK } from "../../nav";
import { listJournal, accountBalances, vatReport, whtReport } from "@/lib/control/queries";
import { fmt } from "@/components/control/ui";
import { ViewModal } from "@/components/control/actions/ActionMenu";
import { DI } from "@/components/control/docs/doc-icons";


const Title = ({ title }: { title: string }) => (
  <>
    <h1 style={{ display: "flex", alignItems: "center", gap: 12, margin: 0, fontSize: 24, fontWeight: 400, color: "var(--primary-700)" }}>
      <span style={{ width: 24, height: 24, display: "inline-flex" }}>{DI.book}</span>{title}
    </h1>
    <div style={{ color: "var(--muted)", margin: "8px 0 22px" }}>สร้างจากเอกสารในระบบ · ณ วันที่ {new Date().toLocaleDateString("th-TH")}</div>
  </>
);

async function PageContent({ params, searchParams }: { params: Promise<{ type: string }>; searchParams: Promise<{ q?: string; month?: string }> }) {
  await connection(); // อ่านข้อมูลจริงทุกครั้ง (Next 16 cacheComponents)
  if (!(await canViewControl())) return null; // ไม่มีสิทธิ์ → ไม่ดึงข้อมูล (layout แสดงข้อความแจ้ง)
  const [{ type }, { q, month: monthIn }] = await Promise.all([params, searchParams]);
  // Object.hasOwn: กัน type อย่าง "constructor" / "__proto__" ที่ไปเจอค่าใน prototype
  if (!Object.hasOwn(ACCOUNTS, type)) notFound();
  const title = ACCOUNTS[type as keyof typeof ACCOUNTS];

  // ---------- สมุดรายวัน ----------
  const book = Object.hasOwn(JOURNAL_BOOK, type) ? JOURNAL_BOOK[type as keyof typeof JOURNAL_BOOK] : undefined;
  if (book) {
    const rows = await listJournal(book, q);
    return (
      <>
        <Title title={title} />
        {rows.length === 0 && <div className="notice">ไม่พบรายการ</div>}
        <form method="get"><input className="input" name="q" defaultValue={q ?? ""} style={{ height: 40, borderRadius: 4, marginBottom: 16 }} placeholder="ค้นหาเลขที่เอกสาร รหัสบัญชี ชื่อ หรือคำอธิบาย" /></form>
        <table className="dtable">
          <thead><tr><th>วันที่</th><th>เลขที่เอกสาร</th><th>คำอธิบาย / ผู้ติดต่อ</th><th>อ้างอิง</th><th style={{ textAlign: "right" }}>ยอด</th><th>สถานะ</th><th>รายละเอียด</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="empty" style={{ padding: "54px 0" }}>ไม่พบรายการในชุดที่ตรวจ</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.date}</td><td className="link">{r.number}</td><td>{r.description}</td><td>{r.reference}</td>
                <td className="num right">{fmt(r.amount)}</td><td>{r.status}</td>
                <td>
                  <ViewModal trigger="ดู" className="btn xs" title={`${r.number} · ${r.description}`} width={640}>
                    <table className="mini">
                      <thead><tr><th>รหัสบัญชี</th><th>ชื่อบัญชี</th><th className="r">เดบิต</th><th className="r">เครดิต</th></tr></thead>
                      <tbody>{r.lines.map((l) => <tr key={l.id}><td>{l.code}</td><td>{l.name}</td><td className="r">{l.debit ? fmt(l.debit) : ""}</td><td className="r">{l.credit ? fmt(l.credit) : ""}</td></tr>)}</tbody>
                      <tfoot><tr><th colSpan={2}>รวม</th><th className="r">{fmt(r.lines.reduce((s, l) => s + l.debit, 0))}</th><th className="r">{fmt(r.lines.reduce((s, l) => s + l.credit, 0))}</th></tr></tfoot>
                    </table>
                    <p className="small muted">อ้างอิงเอกสาร {r.reference}</p>
                  </ViewModal>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="dfoot" style={{ marginTop: 12 }}>{rows.length} รายการ (แสดงสูงสุด 200 รายการล่าสุด)</div>
      </>
    );
  }

  // ---------- รายงานหัก ณ ที่จ่ายรายเดือน (เตรียมยื่น ภ.ง.ด.3 / 53) ----------
  if (type === "wht-report") {
    const now = new Date();
    const month = typeof monthIn === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(monthIn)
      ? monthIn
      : `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const { rows, summary } = await whtReport(month);
    const [y, m] = month.split("-").map(Number);
    const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("th-TH", { month: "long", year: "numeric", timeZone: "UTC" });
    return (
      <>
        <Title title={title} />
        <form method="get" style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 16 }}>
          <label htmlFor="wht-month">เดือนที่จ่าย</label>
          <input id="wht-month" className="input" type="month" name="month" defaultValue={month} style={{ height: 40, borderRadius: 4, width: 180 }} />
          <button className="btn" type="submit">แสดง</button>
        </form>
        <div className="notice" style={{ marginBottom: 16 }}>
          {label} · รวมจากเอกสาร ค่าใช้จ่าย › หัก ณ ที่จ่าย ที่ไม่ได้ยกเลิก · เป็นรายการสำหรับเตรียมยื่น ไม่ใช่หลักฐานว่ายื่นภาษีแล้ว (ยื่นภายในวันที่ 7 ของเดือนถัดไป หรือวันที่ 15 ถ้ายื่นออนไลน์)
        </div>
        <table className="dtable" style={{ maxWidth: 720, marginBottom: 24 }}>
          <thead><tr><th>แบบ</th><th style={{ textAlign: "right" }}>จำนวนราย</th><th style={{ textAlign: "right" }}>เงินได้ที่จ่าย</th><th style={{ textAlign: "right" }}>ภาษีที่หักนำส่ง</th></tr></thead>
          <tbody>
            {summary.length === 0 && <tr><td colSpan={4} className="empty">ไม่มีรายการหัก ณ ที่จ่ายในเดือนนี้</td></tr>}
            {summary.map((g) => <tr key={g.form}><td>{g.form}</td><td className="num right">{g.count}</td><td className="num right">{fmt(g.amount)}</td><td className="num right">{fmt(g.tax)}</td></tr>)}
          </tbody>
          {summary.length > 0 && (
            <tfoot><tr><th>รวม</th><th style={{ textAlign: "right" }}>{rows.length}</th><th style={{ textAlign: "right" }}>{fmt(summary.reduce((s, g) => s + g.amount, 0))}</th><th style={{ textAlign: "right" }}>{fmt(summary.reduce((s, g) => s + g.tax, 0))}</th></tr></tfoot>
          )}
        </table>
        <table className="dtable">
          <thead><tr><th>วันที่</th><th>เลขที่เอกสาร</th><th>ผู้ถูกหัก</th><th>เลขผู้เสียภาษี</th><th>แบบ</th><th>ประเภทเงินได้</th><th style={{ textAlign: "right" }}>อัตรา %</th><th style={{ textAlign: "right" }}>เงินได้</th><th style={{ textAlign: "right" }}>ภาษีที่หัก</th><th /></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={10} className="empty">ไม่พบรายการ</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.date}</td><td className="link">{r.number}</td><td>{r.party}</td><td>{r.taxId || "—"}</td><td>{r.form}</td><td>{r.income}</td>
                <td className="num right">{r.rate}</td><td className="num right">{fmt(r.amount)}</td><td className="num right">{fmt(r.tax)}</td>
                <td><a className="btn xs" href={`/control-company/print/wht/${r.id}`} target="_blank" rel="noreferrer">50 ทวิ</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    );
  }

  // ---------- รายงานภาษีมูลค่าเพิ่ม ----------
  if (type === "vat-sales" || type === "vat-purchase") {
    const rows = await vatReport(type === "vat-sales" ? "sales" : "purchase");
    return (
      <>
        <Title title={title} />
        <table className="dtable">
          <thead><tr><th>วันที่</th><th>เลขที่เอกสาร</th><th>{type === "vat-sales" ? "ลูกค้า" : "ผู้จำหน่าย"}</th><th style={{ textAlign: "right" }}>มูลค่าก่อน VAT</th><th style={{ textAlign: "right" }}>VAT</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={5} className="empty">ไม่พบรายการ</td></tr>}
            {rows.map((r) => <tr key={r.id}><td>{r.date}</td><td className="link">{r.number}</td><td>{r.party}</td><td className="num right">{fmt(r.base)}</td><td className="num right">{fmt(r.vat)}</td></tr>)}
          </tbody>
          <tfoot><tr><th colSpan={3}>รวม</th><th style={{ textAlign: "right" }}>{fmt(rows.reduce((s, r) => s + r.base, 0))}</th><th style={{ textAlign: "right" }}>{fmt(rows.reduce((s, r) => s + r.vat, 0))}</th></tr></tfoot>
        </table>
      </>
    );
  }

  // ---------- บัญชีแยกประเภท / งบ ----------
  const acc = await accountBalances();
  const bal = (a: { debit: number; credit: number }) => a.debit - a.credit;
  const group = (prefix: string) => acc.filter((a) => a.code.startsWith(prefix));
  const sumBal = (xs: typeof acc, sign = 1) => xs.reduce((s, a) => s + sign * bal(a), 0);

  if (type === "report-pl") {
    const rev = group("4"), exp = group("5");
    const totalRev = sumBal(rev, -1), totalExp = sumBal(exp);
    return (
      <>
        <Title title={title} />
        <table className="dtable" style={{ maxWidth: 720 }}>
          <tbody>
            <tr><th colSpan={2}>รายได้</th></tr>
            {rev.map((a) => <tr key={a.code}><td>{a.code} {a.name}</td><td className="num right">{fmt(-bal(a))}</td></tr>)}
            <tr><td><b>รวมรายได้</b></td><td className="num right"><b>{fmt(totalRev)}</b></td></tr>
            <tr><th colSpan={2}>ค่าใช้จ่าย</th></tr>
            {exp.map((a) => <tr key={a.code}><td>{a.code} {a.name}</td><td className="num right">{fmt(bal(a))}</td></tr>)}
            <tr><td><b>รวมค่าใช้จ่าย</b></td><td className="num right"><b>{fmt(totalExp)}</b></td></tr>
            <tr><td><b>กำไร (ขาดทุน) สุทธิ</b></td><td className="num right" style={{ color: totalRev - totalExp < 0 ? "var(--danger)" : "var(--primary-700)" }}><b>{fmt(totalRev - totalExp)}</b></td></tr>
          </tbody>
        </table>
      </>
    );
  }

  if (type === "report-bs") {
    const assets = group("1"), liab = group("2"), eq = group("3");
    const profit = sumBal(group("4"), -1) - sumBal(group("5"));
    const tA = sumBal(assets), tL = sumBal(liab, -1), tE = sumBal(eq, -1) + profit;
    return (
      <>
        <Title title={title} />
        <table className="dtable" style={{ maxWidth: 720 }}>
          <tbody>
            <tr><th colSpan={2}>สินทรัพย์</th></tr>
            {assets.map((a) => <tr key={a.code}><td>{a.code} {a.name}</td><td className="num right">{fmt(bal(a))}</td></tr>)}
            <tr><td><b>รวมสินทรัพย์</b></td><td className="num right"><b>{fmt(tA)}</b></td></tr>
            <tr><th colSpan={2}>หนี้สินและส่วนของผู้ถือหุ้น</th></tr>
            {liab.map((a) => <tr key={a.code}><td>{a.code} {a.name}</td><td className="num right">{fmt(-bal(a))}</td></tr>)}
            {eq.map((a) => <tr key={a.code}><td>{a.code} {a.name}</td><td className="num right">{fmt(-bal(a))}</td></tr>)}
            <tr><td>กำไรสะสมงวดนี้</td><td className="num right">{fmt(profit)}</td></tr>
            <tr><td><b>รวมหนี้สินและส่วนของผู้ถือหุ้น</b></td><td className="num right"><b>{fmt(tL + tE)}</b></td></tr>
          </tbody>
        </table>
        {Math.abs(tA - (tL + tE)) > 0.01 && <div className="notice" style={{ marginTop: 12 }}>งบไม่สมดุล ต่างกัน {fmt(tA - (tL + tE))} (ยังไม่มีบัญชียอดยกมา / ทุน)</div>}
      </>
    );
  }

  // ledger / report-trial / closing
  const tD = acc.reduce((s, a) => s + a.debit, 0), tC = acc.reduce((s, a) => s + a.credit, 0);
  return (
    <>
      <Title title={title} />
      {type === "closing" && (
        <div className="notice" style={{ background: Math.abs(tD - tC) < 0.01 ? "#e3f3ee" : undefined, color: Math.abs(tD - tC) < 0.01 ? "#2f7c68" : undefined }}>
          {Math.abs(tD - tC) < 0.01 ? "✓ งบทดลองสมดุล เดบิตเท่ากับเครดิต พร้อมปิดงวด" : `งบทดลองไม่สมดุล ต่างกัน ${fmt(tD - tC)} ตรวจสอบรายการก่อนปิดงวด`}
        </div>
      )}
      <table className="dtable">
        <thead><tr><th>รหัสบัญชี</th><th>ชื่อบัญชี</th><th style={{ textAlign: "right" }}>เดบิต</th><th style={{ textAlign: "right" }}>เครดิต</th><th style={{ textAlign: "right" }}>ยอดคงเหลือ</th></tr></thead>
        <tbody>
          {acc.length === 0 && <tr><td colSpan={5} className="empty">ยังไม่มีรายการบัญชี</td></tr>}
          {acc.map((a) => (
            <tr key={a.code}>
              <td><a className="link" href={`/control-company/docs/accounts/journal-general?q=${a.code}`}>{a.code}</a></td><td>{a.name}</td>
              <td className="num right">{fmt(a.debit)}</td><td className="num right">{fmt(a.credit)}</td><td className="num right">{fmt(bal(a))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><th colSpan={2}>รวม</th><th style={{ textAlign: "right" }}>{fmt(tD)}</th><th style={{ textAlign: "right" }}>{fmt(tC)}</th><th style={{ textAlign: "right" }}>{fmt(tD - tC)}</th></tr></tfoot>
      </table>
    </>
  );
}

// เนื้อหาหน้าอยู่ใน <Suspense> ของหน้าเอง (Next 16: อ่าน session/ข้อมูลภายใน Suspense → เปลี่ยนหน้าได้ทันที)
export default function Page(props: Parameters<typeof PageContent>[0]) {
  return (
    <Suspense fallback={<p className="muted" style={{ padding: 24 }}>กำลังโหลด...</p>}>
      <PageContent {...props} />
    </Suspense>
  );
}
