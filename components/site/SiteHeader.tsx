"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/lib/i18n";
import { NAV_ORDER, NAV_PATH, href, type NavKey, type Ui } from "@/lib/site/dictionary";

// ส่วนหัวเว็บไซต์ (แถบสีด้านบน + โลโก้ + เมนู + ปุ่มสลับภาษา + เมนูมือถือ)
// คลาสทั้งหมดตรงกับต้นแบบ website-review-v147 (ใช้ CSS ใน app/(site)/site.css)

const desktopBase =
  "px-2.5 xl:px-4 py-2 rounded-lg text-[13px] xl:text-sm font-semibold tracking-wide transition-all duration-200 font-['Prompt'] whitespace-nowrap";
const desktopActive = "text-[#008080] bg-[#008080]/5";
const desktopIdle = "text-slate-600 hover:text-[#008080] hover:bg-slate-50";

const mobileBase = "block px-4 py-3 rounded-xl text-base font-bold tracking-wide transition-all font-['Prompt']";
const mobileActive = "text-[#008080] bg-[#008080]/5 border-l-4 border-[#008080]";
const mobileIdle = "text-slate-600 hover:text-slate-900 hover:bg-slate-50";

export default function SiteHeader({
  locale,
  nav,
  brand,
  companyName,
  ui,
}: {
  locale: Locale;
  nav: Record<NavKey, string>;
  brand: string;
  companyName: string;
  ui: Ui;
}) {
  const pathname = usePathname() ?? `/${locale}`;
  const [open, setOpen] = useState(false);

  // ปิดเมนูมือถือเมื่อเปลี่ยนหน้า (ปรับ state ระหว่าง render แทน useEffect)
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(false);
  }

  // หน้าปัจจุบัน (ไม่รวม /th หรือ /en)
  const rest = pathname.replace(/^\/(th|en)(?=\/|$)/, "") || "";
  const isActive = (key: NavKey) =>
    key === "home" ? rest === "" : rest === NAV_PATH[key] || rest.startsWith(NAV_PATH[key] + "/");

  // ปุ่มสลับภาษา: ไปหน้าเดียวกันในอีกภาษา
  const other: Locale = locale === "th" ? "en" : "th";
  const switchHref = `/${other}${rest}`;

  return (
    <>
      {/* Top Accent Bar */}
      <div className="h-2 w-full bg-[#008080]" />
      {/* Header Navigation */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 transition-all duration-300 shadow-sm">
        <div className="w-full px-3 sm:px-4 lg:px-5">
          <div className="flex items-center justify-between h-24 gap-2 sm:gap-4">
            {/* Logo & Branding */}
            <Link href={href(locale, "home")} className="flex items-center gap-2 sm:gap-3 group min-w-0">
              <div className="w-16 h-16 sm:w-[4.5rem] sm:h-[4.5rem] overflow-hidden flex items-center justify-center group-hover:scale-105 transition-transform duration-300 shrink-0">
                <div className="animated-brand compact" data-astro-cid-ng3z656y="">
                  <div className="brand-art" data-astro-cid-ng3z656y="">
                    {/* eslint-disable-next-line @next/next/no-img-element -- SVG มีแอนิเมชันเฟืองหมุนภายในไฟล์ */}
                    <img src="/site/logo-animated-header.svg" alt={`${companyName} ${ui.logo}`} width={1088} height={976} />
                  </div>
                </div>
              </div>
              <div className="font-['Outfit'] leading-tight min-w-0 max-w-[220px] sm:max-w-[290px]">
                <span className="block text-[10px] sm:text-[13px] font-black tracking-[0.035em] text-slate-900 uppercase">
                  {brand}
                </span>
              </div>
            </Link>

            {/* Desktop Menu */}
            <nav className="hidden lg:flex items-center gap-1 xl:gap-2 ml-auto">
              {NAV_ORDER.map((key) => (
                <Link
                  key={key}
                  href={href(locale, key)}
                  aria-current={isActive(key) ? "page" : undefined}
                  className={`${desktopBase} ${isActive(key) ? desktopActive : desktopIdle}`}
                >
                  {nav[key]}
                </Link>
              ))}
            </nav>

            {/* Language Selector */}
            <div className="flex items-center gap-2 sm:gap-4 shrink-0">
              {/* ใช้ <a> ธรรมดา (โหลดหน้าใหม่) เพื่อให้ <html lang> และ metadata เปลี่ยนตามภาษา */}
              <a
                href={switchHref}
                hrefLang={other}
                lang={other}
                className="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 hover:bg-[#008080] hover:text-white hover:border-transparent transition-all shadow-sm"
              >
                <span className="w-2 h-2 rounded-full bg-[#FFD866]" />
                {ui.switchTo}
              </a>
              {/* Mobile Menu Btn */}
              <button
                id="mobile-menu-btn"
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="lg:hidden p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 hover:text-[#008080] hover:bg-slate-100 transition-all"
                aria-label={ui.toggleMenu}
                aria-controls="mobile-menu"
                aria-expanded={open}
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        <div id="mobile-menu" className={`${open ? "" : "hidden "}lg:hidden border-t border-slate-200 bg-white px-4 pt-2 pb-6 space-y-2`}>
          {NAV_ORDER.map((key) => (
            <Link
              key={key}
              href={href(locale, key)}
              aria-current={isActive(key) ? "page" : undefined}
              className={`${mobileBase} ${isActive(key) ? mobileActive : mobileIdle}`}
            >
              {nav[key]}
            </Link>
          ))}
        </div>
      </header>
    </>
  );
}
