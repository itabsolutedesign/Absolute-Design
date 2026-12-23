"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconOverview, IconCustomers, IconSuppliers, IconQuotation, IconRegister, IconService, IconJobs,
  IconInventory, IconSales, IconBuy, IconExpense, IconAccounts,
} from "@/components/control/icons";

export const NAV = [
  { href: "/control-company/overview", label: "ภาพรวม", Icon: IconOverview },
  { href: "/control-company/customers", label: "ลูกค้า", Icon: IconCustomers },
  { href: "/control-company/suppliers", label: "ผู้จำหน่าย", Icon: IconSuppliers },
  { href: "/control-company/quotations", label: "ใบเสนอราคา", Icon: IconQuotation },
  { href: "/control-company/register", label: "รายการใบเสนอราคา", Icon: IconRegister },
  { href: "/control-company/services", label: "Service Report", Icon: IconService },
  { href: "/control-company/jobs", label: "งานและ PO", Icon: IconJobs },
  { href: "/control-company/inventory", label: "สินค้าและสต็อก", Icon: IconInventory },
  { href: "/control-company/docs/sales", label: "เอกสารขาย", Icon: IconSales },
  { href: "/control-company/docs/buy", label: "เอกสารซื้อ", Icon: IconBuy },
  { href: "/control-company/docs/expenses", label: "ค่าใช้จ่าย", Icon: IconExpense },
  { href: "/control-company/docs/accounts", label: "บริหารบัญชี", Icon: IconAccounts },
];

export default function AppRail({ logout }: { logout: React.ReactNode }) {
  const path = usePathname();
  return (
    <nav className="cc-rail" aria-label="เมนูหลัก">
      {NAV.map(({ href, label, Icon }) => (
        <Link key={href} href={href} className={path === href || path.startsWith(href + "/") ? "active" : ""} aria-label={label}>
          <Icon />
          <span className="tip">{label}</span>
        </Link>
      ))}
      <div className="spacer" />
      <Link href="/ab-admin" aria-label="กลับหลังบ้าน">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 11.5 12 5l8 6.5M6.5 9.5V19h11V9.5M10 19v-5h4v5" />
        </svg>
        <span className="tip">กลับหลังบ้าน</span>
      </Link>
      {logout}
    </nav>
  );
}
