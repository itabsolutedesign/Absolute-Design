"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { helpForPath } from "@/lib/help";

type SubItem = { label: string; href: string };
type Item = {
  label: string;
  icon: string;
  href?: string; // เมนูปกติ
  children?: SubItem[]; // เมนูที่มีเมนูย่อย
};
type Group = { title?: string; separated?: boolean; items: Item[] }; // separated = มีเส้นคั่นด้านบน (ไม่มีหัวข้อ)

// path ของไอคอน (viewBox 24x24, stroke)
const icons = {
  home: "M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10",
  users:
    "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5ZM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 5.2a3.25 3.25 0 0 1 0 6.1",
  box: "M12 3 4 7.5v9L12 21l8-4.5v-9L12 3ZM4 7.5l8 4.5 8-4.5M12 12v9",
  cart: "M3.5 4.5h2l2 10h9.5l2-7.5H6.5M9.5 19.5h.01M16.5 19.5h.01",
  tool: "M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17v3h3l5.2-5.2a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.5-.5-.5-2.5 2.5-2.5Z",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
  inbox: "M3.5 13.5h5l1.5 2.5h4l1.5-2.5h5M5.5 5h13l2 8.5V19a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-5.5L5.5 5Z",
  doc: "M7.5 3.5H14l4 4v11a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 18.5v-13a1.5 1.5 0 0 1 1.5-1.5ZM14 3.5V8h4M9 12h6M9 15.5h6",
  building:
    "M5 20V5.5A1.5 1.5 0 0 1 6.5 4h7A1.5 1.5 0 0 1 15 5.5V20M15 9.5h2.5A1.5 1.5 0 0 1 19 11v9M3 20h18M8.5 8h3M8.5 12h3M8.5 16h3",
  logout: "M14 4.5h3.5A1.5 1.5 0 0 1 19 6v12a1.5 1.5 0 0 1-1.5 1.5H14M10 16.5 14.5 12 10 7.5M14.5 12H4.5",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  chevron: "M6 9l6 6 6-6",
  cloud: "M7 18.5h10.5a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.6 9.2 4.75 4.75 0 0 0 7 18.5Z",
  chart: "M4 20h16M7 16v-5M12 16V7M17 16v-8",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  book: "M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5v-15ZM5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 7h6",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01",
  external: "M14 4h6v6M20 4l-9 9M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10",
} as const;

function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof icons; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={icons[name]} />
    </svg>
  );
}

const groups: Group[] = [
  {
    items: [
      { label: "ภาพรวม", href: "/ab-admin/overview", icon: "home" },
      { label: "ข้อความติดต่อ", href: "/ab-admin/enquiries", icon: "inbox" },
      { label: "สถิติการเข้าชม", href: "/ab-admin/stats", icon: "chart" },
      { label: "คำสั่งซื้อ", href: "/ab-admin/orders", icon: "cart" },
      {
        label: "สินค้า",
        icon: "box",
        children: [
          { label: "รายการสินค้า", href: "/ab-admin/products" },
          { label: "จัดกลุ่มสินค้า", href: "/ab-admin/products/categories" },
        ],
      },
      { label: "ผู้ใช้งาน", href: "/ab-admin/users", icon: "users" },
      { label: "ระบบควบคุมบริษัท", href: "/control-company", icon: "grid" },
    ],
  },
  {
    items: [
      {
        label: "จัดการหน้าเว็บ",
        icon: "globe",
        children: [
          { label: "หน้าแรก", href: "/ab-admin/website/home" },
          { label: "เกี่ยวกับเรา", href: "/ab-admin/website/about" },
          { label: "บริการ (หน้า)", href: "/ab-admin/website/services" },
          { label: "รายการบริการ", href: "/ab-admin/services" },
          { label: "กลุ่มการให้บริการ", href: "/ab-admin/services/groups" },
          { label: "สินค้า (หน้า)", href: "/ab-admin/website/products" },
          { label: "ผลงาน (หน้า)", href: "/ab-admin/website/portfolio" },
          { label: "รายการผลงาน", href: "/ab-admin/website/works" },
          { label: "บทความและข่าวสาร (หน้า)", href: "/ab-admin/website/news" },
          { label: "ติดต่อเรา", href: "/ab-admin/website/contact" },
          { label: "ส่วนหัวและส่วนท้าย", href: "/ab-admin/website/layout" },
        ],
      },
      {
        label: "เนื้อหา",
        icon: "doc",
        children: [
          { label: "รายการเนื้อหา", href: "/ab-admin/contents" },
          { label: "จัดกลุ่มเนื้อหา", href: "/ab-admin/contents/categories" },
        ],
      },
    ],
  },
  {
    items: [{ label: "ตั้งค่าระบบ", href: "/ab-admin/settings", icon: "building" }], // แท็บ: ข้อมูลบริษัท · Key · การจัดเก็บข้อมูล
  },
  {
    separated: true,
    items: [{ label: "คู่มือการใช้งาน", href: "/ab-admin/help", icon: "book" }],
  },
];

function NavContent({ pathname, onLogout, loggingOut }: {
  pathname: string;
  onLogout: () => void;
  loggingOut: boolean;
}) {
  const matches = (href: string) =>
    href === "/ab-admin/overview"
      ? pathname === "/ab-admin" || pathname === href
      : pathname === href || pathname.startsWith(href + "/");

  // เมนูย่อยที่ถูกเลือก = ตัวที่ path ตรงและยาวที่สุด (กัน "รายการสินค้า" ติดไปด้วยตอนอยู่หน้า "จัดกลุ่มสินค้า")
  const activeChild = (children: SubItem[]) =>
    children
      .filter((c) => matches(c.href))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  // กลุ่มที่มีเมนูย่อยตรงกับหน้าปัจจุบัน
  const activeGroups = () =>
    groups.flatMap((g) =>
      g.items.filter((item) => item.children && activeChild(item.children)).map((item) => item.label)
    );

  const [openKeys, setOpenKeys] = useState<string[]>(activeGroups);

  // เปิดกลุ่มอัตโนมัติเมื่อเข้าหน้าที่อยู่ในเมนูย่อย (ปรับ state ระหว่าง render แทน useEffect)
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    const add = activeGroups().filter((l) => !openKeys.includes(l));
    if (add.length) setOpenKeys([...openKeys, ...add]);
  }

  const toggle = (key: string) =>
    setOpenKeys((k) => (k.includes(key) ? k.filter((x) => x !== key) : [...k, key]));

  const linkBase =
    "relative flex h-11 items-center gap-3 rounded-xl px-3 text-[0.95rem] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd866]";
  const idle = "text-[#cfe6e6] hover:bg-white/10 hover:text-white";
  // เมนูที่เปิดอยู่: พื้นขาว ตัวอักษร teal และขีดเหลืองด้านซ้าย (สีเดียวกับเว็บไซต์)
  const on =
    "bg-white font-semibold text-[#064f4f] shadow-[0_6px_16px_-8px_rgba(0,0,0,0.45)] before:absolute before:-left-3 before:top-2 before:bottom-2 before:w-1 before:rounded-r-full before:bg-[#ffd866]";

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-5 pt-6">
        <Link
          href="/ab-admin/overview"
          className="flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd866]"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white p-1 shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element -- โลโก้บริษัท */}
            <img src="/site/logo-mark.png" alt="" className="h-full w-full object-contain" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[0.95rem] font-semibold tracking-wide text-white">Absolute Design</span>
            <span className="block text-xs text-[#8cc5c5]">ระบบจัดการหลังบ้าน</span>
          </span>
        </Link>
      </div>
      <div className="mx-5 mb-4 h-px bg-gradient-to-r from-[#ffd866]/60 via-white/15 to-transparent" aria-hidden="true" />

      <nav aria-label="เมนูผู้ดูแล" className="admin-scroll flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((g, i) => (
          <div key={i} className={g.title ? "mt-6" : g.separated ? "mt-6 border-t border-white/10 pt-4" : ""}>
            {g.title && (
              <p className="mb-1.5 px-3 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[#8cc5c5]">{g.title}</p>
            )}
            <ul className="flex flex-col gap-0.5">
              {g.items.map((item) => {
                const icon = <Icon name={item.icon as keyof typeof icons} />;

                // เมนูที่มีเมนูย่อย
                if (item.children) {
                  const current = activeChild(item.children);
                  const open = openKeys.includes(item.label);
                  const panelId = `sub-${item.label}`;
                  return (
                    <li key={item.label}>
                      <button
                        type="button"
                        onClick={() => toggle(item.label)}
                        aria-expanded={open}
                        aria-controls={panelId}
                        className={`${linkBase} w-full text-left ${
                          current && !open ? "bg-white/10 font-semibold text-white" : idle
                        }`}
                      >
                        {icon}
                        <span className="flex-1">{item.label}</span>
                        <Icon
                          name="chevron"
                          className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
                        />
                      </button>
                      {open && (
                        <ul id={panelId} className="ml-[1.4rem] mt-1 mb-1 flex flex-col gap-0.5 border-l border-white/15 pl-3">
                          {item.children.map((c) => {
                            const active = c.href === current;
                            return (
                              <li key={c.href}>
                                <Link
                                  href={c.href}
                                  aria-current={active ? "page" : undefined}
                                  className={`relative flex h-10 items-center rounded-xl px-3 text-[0.9rem] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd866] ${
                                    active ? on.replace("before:-left-3", "before:-left-[0.8rem]") : idle
                                  }`}
                                >
                                  {c.label}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                }

                // เมนูปกติ
                const active = matches(item.href!);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href!}
                      aria-current={active ? "page" : undefined}
                      className={`${linkBase} ${active ? on : idle}`}
                    >
                      {icon}
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-1 border-t border-white/10 p-3">
        {/* คู่มือของหน้าที่เปิดอยู่ (ซ่อนเมื่ออยู่ในหน้าคู่มือแล้ว) */}
        {!pathname.startsWith("/ab-admin/help") && (
          <Link
            href={(() => {
              const topic = helpForPath(pathname);
              return topic ? `/ab-admin/help/${topic.slug}` : "/ab-admin/help";
            })()}
            className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[0.95rem] text-[#ffd866] transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd866]"
          >
            <Icon name="help" />
            วิธีใช้หน้านี้
          </Link>
        )}
        <a
          href="/th"
          target="_blank"
          rel="noreferrer"
          className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[0.95rem] text-[#cfe6e6] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd866]"
        >
          <Icon name="external" />
          ดูหน้าเว็บไซต์
        </a>
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[0.95rem] text-[#cfe6e6] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd866] disabled:opacity-60"
        >
          <Icon name="logout" />
          {loggingOut ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}
        </button>
      </div>
    </div>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // ปิดเมนูมือถือเมื่อเปลี่ยนหน้า
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(false);
  }

  // กด Esc เพื่อปิด
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      router.push("/admin-login");
      router.refresh();
    }
  }

  return (
    <>
      {/* เดสก์ท็อป */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-gradient-to-b from-[#066060] via-[#055353] to-[#043d3d] shadow-[4px_0_24px_-12px_rgba(0,0,0,0.5)] md:block">
        <NavContent pathname={pathname} onLogout={logout} loggingOut={loggingOut} />
      </aside>

      {/* มือถือ: แถบบน + ลิ้นชัก */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 bg-gradient-to-r from-[#066060] to-[#055353] px-3 text-white shadow-md md:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="เปิดเมนู"
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="grid h-10 w-10 place-items-center rounded-md hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd866]"
        >
          <Icon name="menu" />
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element -- โลโก้บริษัท */}
        <img src="/site/logo-mark.png" alt="" className="h-8 w-8 rounded-lg bg-white p-0.5" />
        <span className="font-semibold">ระบบจัดการหลังบ้าน</span>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="ปิดเมนู"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/50"
          />
          <aside
            id="mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label="เมนูผู้ดูแล"
            className="relative h-full w-72 max-w-[85%] bg-gradient-to-b from-[#066060] via-[#055353] to-[#043d3d]"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="ปิดเมนู"
              className="absolute right-3 top-4 grid h-9 w-9 place-items-center rounded-md text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd866]"
            >
              <Icon name="close" />
            </button>
            <NavContent pathname={pathname} onLogout={logout} loggingOut={loggingOut} />
          </aside>
        </div>
      )}
    </>
  );
}