import { Suspense } from "react";
import { controlPerms } from "@/lib/control/session";
import { connection } from "next/server";
import { listProducts, productQuoteHistory, supplierOptions } from "@/lib/control/queries";
import { PageHead, Pager, SearchBox, fmt } from "@/components/control/ui";
import FormModal from "@/components/control/actions/FormModal";
import FilterSelect from "@/components/control/actions/FilterSelect";
import { ActionButton, ViewModal } from "@/components/control/actions/ActionMenu";
import { productFields } from "@/lib/control/forms";
import { saveProduct, deleteProduct } from "@/lib/control/actions/products";

export const metadata = { title: "สินค้าและสต็อก" };

async function InventoryPageContent({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; stock?: string; pub?: string }> }) {
  await connection(); // อ่านข้อมูลจริงทุกครั้ง (Next 16 cacheComponents)
  const can = await controlPerms();
  if (!can.view) return null; // ไม่มีสิทธิ์ → ไม่ดึงข้อมูล (layout แสดงข้อความแจ้ง)
  const sp = await searchParams;
  const [{ rows: products, total, page, pages }, suppliers] = await Promise.all([listProducts(sp), supplierOptions()]);
  const fields = productFields(suppliers);
  const histories = await Promise.all(products.map((p) => productQuoteHistory(p.id, p.part)));
  return (
    <>
      <PageHead title="สินค้าและสต็อก" />
      <div className="panel">
        {can.create && (
          <div className="toolbar">
            <FormModal trigger="เพิ่มสินค้า" triggerClass="btn primary" triggerStyle={{ height: 46 }} title="เพิ่มสินค้า" fields={fields} action={saveProduct} />
          </div>
        )}
        <div className="toolbar" style={{ marginTop: 18 }}>
          <SearchBox q={sp.q} placeholder="ค้นหา Part No., Serial No., รายละเอียด หรือ Supplier" />
          <FilterSelect param="stock" width={174} options={[
            { value: "", label: "ทั้งหมด" }, { value: "in", label: "มีสต็อก" }, { value: "none", label: "ไม่มีสต็อก" }, { value: "pending", label: "รอยืนยันจำนวน" },
          ]} />
          <FilterSelect param="pub" width={190} options={[
            { value: "", label: "เผยแพร่: ทั้งหมด" }, { value: "yes", label: "เผยแพร่ได้" }, { value: "no", label: "เผยแพร่ไม่ได้ (ภายใน)" },
          ]} />
        </div>
        <div className="table-wrap">
          <table className="tbl teal">
            <thead>
              <tr>
                <th>Part No.</th><th>รายละเอียดสินค้า</th><th>คงเหลือ<br />ยืนยัน</th><th>จอง<br />แล้ว</th><th>พร้อมขาย</th>
                <th>สภาพ</th><th>ราคาซื้อ<br />อ้างอิง</th><th>ราคาที่เคยเสนอ<br />ล่าสุด / หน่วย (ก่อน<br />VAT)</th><th>คำสั่ง</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 && <tr><td colSpan={9} className="empty">ไม่พบสินค้า</td></tr>}
              {products.map((p, i) => (
                <tr key={p.id}>
                  <td style={{ textAlign: "left", width: 150 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.images[0] && <img src={p.images[0]} alt={p.part} className="thumb" loading="lazy" title={p.images.length > 1 ? `${p.images.length} รูป` : undefined} />}
                    <span className="link" style={{ lineHeight: 1.6 }}>{p.part}</span>
                    <span className="sub" style={{ color: p.publishable ? "var(--primary)" : "var(--muted-2)" }}>{p.publishable ? "● เผยแพร่ได้" : "○ ภายในเท่านั้น"}</span>
                    {p.web && (
                      <a className="sub" href={`/th/products/${p.web.slug}`} target="_blank" rel="noreferrer" title="สต็อกบนเว็บไซต์ = พร้อมขาย">
                        🌐 บนเว็บ: {p.web.name}{p.web.isActive ? "" : " (ปิดขาย)"}
                      </a>
                    )}
                  </td>
                  <td style={{ maxWidth: 290, lineHeight: 1.6 }}>{p.desc}</td>
                  <td style={{ width: 80, lineHeight: 1.6 }}>{p.stock}</td>
                  <td>{p.reserved}</td>
                  <td style={{ width: 80, lineHeight: 1.6 }}>{p.ready}</td>
                  <td>{p.cond}</td>
                  <td style={{ width: 100, lineHeight: 1.6 }}>{p.cost}{p.supplier && <span className="sub">{p.supplier}</span>}</td>
                  <td>{p.last}</td>
                  <td>
                    <div className="actions">
                      <ViewModal trigger="ดูสต็อกและราคา" title={`สต็อกและราคา · ${p.part}`} style={{ height: 38 }}>
                        <dl className="kv">
                          <dt>รายละเอียด</dt><dd>{p.desc}</dd>
                          <dt>คงเหลือยืนยัน</dt><dd>{p.stock}</dd>
                          <dt>จองแล้ว / พร้อมขาย</dt><dd>{p.reserved} / {p.ready}</dd>
                          <dt>สภาพ</dt><dd>{p.cond}</dd>
                          <dt>ราคาซื้ออ้างอิง</dt><dd>{p.cost}{p.supplier && ` · ${p.supplier}`}</dd>
                          <dt>ราคาเสนอล่าสุด</dt><dd>{p.last}</dd>
                        </dl>
                        <h4 style={{ margin: "22px 0 0" }}>ประวัติราคาที่เคยเสนอ</h4>
                        <table className="mini">
                          <thead><tr><th>ใบเสนอราคา</th><th>วันที่</th><th>ลูกค้า</th><th className="r">จำนวน</th><th className="r">ราคา/หน่วย</th></tr></thead>
                          <tbody>
                            {histories[i].length === 0 && <tr><td colSpan={5} className="muted">ยังไม่เคยเสนอราคาสินค้านี้</td></tr>}
                            {histories[i].map((h) => (
                              <tr key={h.id}><td>{h.qt}</td><td>{h.date}</td><td>{h.customer}</td><td className="r">{h.qty} {h.unit}</td><td className="r">{fmt(h.price)}</td></tr>
                            ))}
                          </tbody>
                        </table>
                      </ViewModal>
                      {can.edit && (
                        <FormModal trigger="แก้ไขข้อมูล" triggerClass="btn sm" triggerStyle={{ height: 38 }} title={`แก้ไขสินค้า ${p.part}`}
                          fields={fields} action={saveProduct} hidden={{ id: p.id }} initial={p.raw} />
                      )}
                      {can.delete && <ActionButton label="ลบ" className="btn xs danger" danger run={deleteProduct.bind(null, p.id)} confirm={`ลบสินค้า ${p.part}? ลบแล้วกู้คืนไม่ได้`} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager total={total} page={page} pages={pages} query={sp} />
      </div>
    </>
  );
}

// เนื้อหาหน้าอยู่ใน <Suspense> ของหน้าเอง (Next 16: อ่าน session/ข้อมูลภายใน Suspense → เปลี่ยนหน้าได้ทันที)
export default function InventoryPage(props: Parameters<typeof InventoryPageContent>[0]) {
  return (
    <Suspense fallback={<p className="muted" style={{ padding: 24 }}>กำลังโหลด...</p>}>
      <InventoryPageContent {...props} />
    </Suspense>
  );
}
