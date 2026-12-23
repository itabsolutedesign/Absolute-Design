// ไอคอนเมนู (stroke 1.6) — ตรงกับต้นแบบ
import type { SVGProps } from "react";

const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const IconOverview = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} width={23} height={23} aria-hidden {...p}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
);

export const IconCustomers = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} width={23} height={23} aria-hidden {...p}><circle cx="9" cy="8" r="3" /><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v3" /></svg>
);

export const IconSuppliers = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} width={23} height={23} aria-hidden {...p}><path d="M2.5 6.5h11v10h-11zM13.5 10h4l3 3.5v3h-7M6.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" /></svg>
);

export const IconQuotation = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} width={23} height={23} aria-hidden {...p}><path d="M14 3H5v18h14V8zM14 3v5h5M8 12h8M8 16h5" /></svg>
);

export const IconRegister = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} width={23} height={23} aria-hidden {...p}><path d="M8 3h12v18H8M4 3h4v18H4M11 8h6M11 12h6M11 16h4" /></svg>
);

export const IconService = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} width={23} height={23} aria-hidden {...p}><path d="M6 3h12v18H6zM9 7h6M9 11h6M9 15h3" /></svg>
);

export const IconJobs = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} width={23} height={23} aria-hidden {...p}><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V3h8v4M3 12h18M10 12v3h4v-3" /></svg>
);

export const IconInventory = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} width={23} height={23} aria-hidden {...p}><path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10M7 5l9 4" /></svg>
);

export const IconSales = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} width={23} height={23} aria-hidden {...p}><circle cx="12" cy="12" r="9" /><path d="M15 8h-4a2.5 2.5 0 0 0 0 5h2a2.5 2.5 0 0 1 0 5H9m3-13v15" /></svg>
);

export const IconBuy = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} width={23} height={23} aria-hidden {...p}><path d="M2 3h3l3 12h11l3-9H6M9 18h10" /><circle cx="9" cy="21" r="1" /><circle cx="18" cy="21" r="1" /></svg>
);

export const IconExpense = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} width={23} height={23} aria-hidden {...p}><path d="M5 3h14v19l-3-2-4 2-4-2-3 2V3ZM8 7h8M8 11h8M8 15h5" /></svg>
);

export const IconAccounts = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} width={23} height={23} aria-hidden {...p}><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V3h8v4M3 12h18M10 12v3h4v-3" /></svg>
);
