import { fmt, pageHref } from "@/components/control/ui";
import FormModal, { type Field, type ActionResult } from "@/components/control/actions/FormModal";
import { ActionMenu, StatusSelect, type MenuItem } from "@/components/control/actions/ActionMenu";
import { DocFilters, SelectAll } from "./DocClient";

export type DocRow = {
  id: string; date: string; no: string; refs?: string; party: string; due: string; total: number; wht?: number;
  status: string; statusLabel: string; tone?: "green" | "gray" | "amber"; source: string;
  raw: Record<string, string | number | null>;
};

export default function DocTable({
  title, crumb, kind, rows, partyLabel = "ชื่อลูกค้า / โปรเจ็ค", dueLabel = "ครบกำหนด", amountLabel = "ยอดรวม", sumLabel = "ยอดรวมรายการที่แสดง", statuses,
  count, page, pages, sum, query, fields, save, setStatus, extraMenu = () => [], remove, duplicate,
  can = { create: true, edit: true, delete: true },
}: {
  title: string; crumb: string; kind: string; rows: DocRow[]; partyLabel?: string; dueLabel?: string; amountLabel?: string; sumLabel?: string;
  statuses: { value: string; label: string }[];
  count: number; page: number; pages: number; sum: number; query: Record<string, string | undefined>;
  fields: Field[];
  save: (fd: FormData) => Promise<ActionResult>;
  setStatus: (id: string, status: string) => Promise<ActionResult>;
  remove: (id: string) => Promise<ActionResult>;
  duplicate: (id: string) => Promise<ActionResult>;
  extraMenu?: (r: DocRow) => MenuItem[];
  /** สิทธิ์ของผู้ใช้ (ซ่อนปุ่มที่ใช้ไม่ได้ — server action / API ตรวจซ้ำเสมอ) · ส่งออก CSV ต้องมีสิทธิ์แก้ไข */
  can?: { create: boolean; edit: boolean; delete: boolean };
}) {
  const from = count ? (page - 1) * 20 + 1 : 0;
  const to = (page - 1) * 20 + rows.length;
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n <= 3 || n === pages || Math.abs(n - page) <= 1);
  const today = new Date().toISOString().slice(0, 10);
  const formId = `sel-${kind}`;
  return (
    <>
      <div className="docs-title">
        <div>
          <h1>{title}</h1>
          <div className="crumb">{crumb} › {title} › {query.status ? statuses.find((s) => s.value === query.status)?.label : "แสดงทั้งหมด"}</div>
        </div>
        {can.create && (
          <FormModal trigger="＋ สร้างใหม่" triggerClass="btn create" title={`สร้าง${title}`} fields={fields} action={save}
            initial={{ date: today, status: statuses[0]?.value, vatRate: "7" }} />
        )}
      </div>

      <div className="docs-filters">
        <DocFilters statuses={statuses} />
        <span className="sp" />
        <form method="get" style={{ display: "contents" }}>
          {Object.entries(query).filter(([k, v]) => v && k !== "q" && k !== "page").map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <input name="q" defaultValue={query.q ?? ""} placeholder="ค้นหาเลขที่เอกสาร / ผู้ติดต่อ" style={{ width: 210 }} />
        </form>
        <a className="btn" href="?">ล้าง</a>
        {can.edit && <button className="btn" type="submit" form={formId}>ส่งออก CSV</button>}
      </div>

      <form id={formId} method="get" action="/api/control-company/export/documents" target="_blank">
        <input type="hidden" name="kind" value={kind} />
        <div style={{ maxHeight: 520, overflow: "auto", border: "1px solid #e1eaea" }}>
          <table className="dtable">
            <thead>
              <tr>
                <th style={{ width: 40 }}><SelectAll form={formId} /></th>
                <th style={{ width: 110 }}>วันที่</th>
                <th style={{ width: 178 }}>เลขที่เอกสาร</th>
                <th>{partyLabel}</th>
                <th style={{ width: 130 }}>{dueLabel}</th>
                <th style={{ width: 120, textAlign: "right" }}>{amountLabel}</th>
                <th style={{ width: 200 }}>สถานะ</th>
                <th style={{ width: 50, textAlign: "right" }}>···</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={8} className="empty">ไม่พบรายการ</td></tr>}
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><input type="checkbox" name="ids" value={r.id} aria-label={r.no} /></td>
                  <td>{r.date}</td>
                  <td><span className="link" style={{ fontSize: 13 }}>{r.no}</span>{r.refs && <span className="sub">{r.refs}</span>}</td>
                  <td>{r.party}</td>
                  <td>{r.due}</td>
                  <td className="num right">
                    {fmt(r.total)}
                    {!!r.wht && <span className="sub" title="หัก ณ ที่จ่าย · ยอดสุทธิ">หัก {fmt(r.wht)} · สุทธิ {fmt(r.total - r.wht)}</span>}
                  </td>
                  <td>
                    {can.edit
                      ? <StatusSelect compact width={180} value={r.status} options={statuses.some((s) => s.value === r.status) ? statuses : [{ value: r.status, label: r.statusLabel }, ...statuses]} onChange={setStatus.bind(null, r.id)} />
                      : r.statusLabel}
                  </td>
                  <td className="right">
                    {(() => {
                      const items: MenuItem[] = [
                        ...(can.edit ? [{ label: "เปิด / แก้ไข", form: { title: `${title} ${r.no}`, fields, action: save, hidden: { id: r.id }, initial: r.raw } }] : []),
                        ...extraMenu(r),
                        ...(can.create ? [{ label: "คัดลอกเป็นเอกสารใหม่", run: duplicate.bind(null, r.id) }] : []),
                        ...(can.delete ? [{ label: "ลบ", run: remove.bind(null, r.id), confirm: `ลบ ${r.no}? ลบแล้วกู้คืนไม่ได้ (ถ้าต้องการเก็บประวัติ ให้เปลี่ยนสถานะเป็นยกเลิกแทน)`, danger: true }] : []),
                      ];
                      return items.length ? <ActionMenu label="···" className="btn icon" items={items} /> : null;
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </form>

      <div className="dpager">
        <a href={pageHref(query, 1)}><button aria-label="หน้าแรก">|‹</button></a>
        <a href={pageHref(query, Math.max(1, page - 1))}><button aria-label="ก่อนหน้า">‹</button></a>
        {nums.map((n, i) => (
          <span key={n} style={{ display: "contents" }}>
            {i > 0 && n - nums[i - 1] > 1 && <span>…</span>}
            <a href={pageHref(query, n)}><button className={n === page ? "on" : ""}>{n}</button></a>
          </span>
        ))}
        <a href={pageHref(query, Math.min(pages, page + 1))}><button aria-label="ถัดไป">›</button></a>
        <a href={pageHref(query, pages)}><button aria-label="หน้าสุดท้าย">›|</button></a>
        <span style={{ marginLeft: 6 }}>รายการต่อหน้า</span>
        <select defaultValue="20" aria-label="รายการต่อหน้า"><option>20</option></select>
        <span>{count ? `${from}–${to} จาก ${count}` : "0 รายการ"}</span>
        <span className="sp" />
        <div className="dsum">{sumLabel} <b className="num">{fmt(sum)}</b><small>รวมรายการยกเลิกตามตัวกรอง</small></div>
      </div>
      <div className="dfoot">{count} รายการ{can.edit && " · ส่งออก CSV: ติ๊กเลือกเฉพาะบางรายการได้ ถ้าไม่ติ๊กจะส่งออกทั้งหมด"}</div>
    </>
  );
}
