import { Suspense } from "react";
import { controlPerms } from "@/lib/control/session";
import { connection } from "next/server";
import { listSuppliers } from "@/lib/control/queries";
import { PageHead, SearchBox } from "@/components/control/ui";
import FormModal from "@/components/control/actions/FormModal";
import { ActionButton } from "@/components/control/actions/ActionMenu";
import { supplierFields } from "@/lib/control/forms";
import { saveSupplier, deleteSupplier, nextSupplierCode } from "@/lib/control/actions/suppliers";

export const metadata = { title: "ผู้จำหน่าย" };

async function SuppliersPageContent({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await connection(); // อ่านข้อมูลจริงทุกครั้ง (Next 16 cacheComponents)
  const can = await controlPerms();
  if (!can.view) return null; // ไม่มีสิทธิ์ → ไม่ดึงข้อมูล (layout แสดงข้อความแจ้ง)
  const { q } = await searchParams;
  const [suppliers, nextCode] = await Promise.all([listSuppliers(q), can.create ? nextSupplierCode() : ""]);
  return (
    <>
      <PageHead title="ผู้จำหน่าย / ผู้รับเงิน" />
      <div className="btn-row">
        {can.create && (
          <FormModal trigger="เพิ่มข้อมูล" triggerClass="btn primary" title="ผู้จำหน่าย · เพิ่มข้อมูล" fields={supplierFields} action={saveSupplier} initial={{ code: nextCode }} />
        )}
        <span className="muted" style={{ alignSelf: "center" }}>
          ใช้เป็นตัวเลือก “ผู้จำหน่าย / ผู้รับเงิน” ในเอกสารซื้อและค่าใช้จ่าย และ Supplier ของสินค้า
        </span>
      </div>
      <div className="card" style={{ padding: 24, borderRadius: 18 }}>
        <div className="toolbar" style={{ marginBottom: 16 }}>
          <SearchBox q={q} placeholder="ค้นหาชื่อ รหัส เลขผู้เสียภาษี โทร หรืออีเมล" />
          <span style={{ color: "var(--text-2)", marginLeft: 8 }}>{suppliers.length} รายการ</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="tbl teal">
            <thead>
              <tr>
                <th style={{ width: 90 }}>รหัส</th>
                <th>ชื่อ</th>
                <th>เลขผู้เสียภาษี</th>
                <th>ติดต่อ</th>
                <th className="r">เอกสาร</th>
                <th className="r">สินค้า</th>
                {(can.edit || can.delete) && <th />}
              </tr>
            </thead>
            <tbody>
              {suppliers.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted" style={{ textAlign: "center", padding: 32 }}>
                    {q ? "ไม่พบผู้จำหน่ายที่ค้นหา" : "ยังไม่มีผู้จำหน่าย — กด “เพิ่มข้อมูล”"}
                  </td>
                </tr>
              )}
              {suppliers.map((x) => {
                const used = x._count.documents + x._count.products;
                return (
                  <tr key={x.id}>
                    <td>{x.code}</td>
                    <td>
                      {x.name}
                      {x.address && <div className="small muted" style={{ whiteSpace: "pre-line" }}>{x.address}</div>}
                    </td>
                    <td>{x.taxId ?? "—"}</td>
                    <td>
                      {x.phone && <div>{x.phone}</div>}
                      {x.email && <div className="small muted">{x.email}</div>}
                      {!x.phone && !x.email && "—"}
                    </td>
                    <td className="r">{x._count.documents}</td>
                    <td className="r">{x._count.products}</td>
                    {(can.edit || can.delete) && (
                      <td className="r" style={{ whiteSpace: "nowrap" }}>
                        {can.edit && (
                          <FormModal
                            trigger="แก้ไข"
                            triggerClass="btn xs"
                            title={`แก้ไขผู้จำหน่าย ${x.code}`}
                            fields={supplierFields}
                            action={saveSupplier}
                            hidden={{ id: x.id }}
                            initial={{ code: x.code, name: x.name, taxId: x.taxId ?? "", phone: x.phone ?? "", email: x.email ?? "", address: x.address ?? "" }}
                          />
                        )}{" "}
                        {can.delete &&
                          (used ? (
                            <button type="button" className="btn xs" disabled title={`มีเอกสาร ${x._count.documents} · สินค้า ${x._count.products} รายการผูกอยู่ — ลบไม่ได้`}>
                              ลบ
                            </button>
                          ) : (
                            <ActionButton label="ลบ" className="btn xs danger" danger run={deleteSupplier.bind(null, x.id)} confirm={`ลบผู้จำหน่าย ${x.code} · ${x.name}? ลบแล้วกู้คืนไม่ได้`} />
                          ))}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

// เนื้อหาหน้าอยู่ใน <Suspense> ของหน้าเอง (Next 16: อ่าน session/ข้อมูลภายใน Suspense → เปลี่ยนหน้าได้ทันที)
export default function SuppliersPage(props: Parameters<typeof SuppliersPageContent>[0]) {
  return (
    <Suspense fallback={<p className="muted" style={{ padding: 24 }}>กำลังโหลด...</p>}>
      <SuppliersPageContent {...props} />
    </Suspense>
  );
}
