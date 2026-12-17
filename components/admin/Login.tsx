"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { adminFont as plex } from "@/components/admin/font";
import { TURNSTILE_SITE_KEY, loadTurnstile, turnstileApi } from "@/lib/turnstile-client";


// ?next= ไปได้เฉพาะหน้าหลังบ้าน / ระบบควบคุมบริษัทในเว็บนี้ (กัน open redirect เช่น /%09/evil.com)
function safeNext(raw: string | null): string {
  const fallback = "/ab-admin";
  if (!raw || raw.length > 2000 || /[\u0000-\u001f\u007f\\]/.test(raw)) return fallback;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return fallback;
    const p = url.pathname;
    const allowed = p === "/ab-admin" || p.startsWith("/ab-admin/") || p === "/control-company" || p.startsWith("/control-company/");
    if (!allowed || p.startsWith("//")) return fallback;
    return p + url.search + url.hash;
  } catch {
    return fallback;
  }
}

export default function AdminLoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Cloudflare Turnstile (เมื่อตั้ง NEXT_PUBLIC_TURNSTILE_SITE_KEY) — ต้องผ่านก่อนกดเข้าสู่ระบบ
  const [captcha, setCaptcha] = useState("");
  const [captchaFailed, setCaptchaFailed] = useState(false);
  const captchaBox = useRef<HTMLDivElement>(null);
  const captchaId = useRef<string | null>(null);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let cancelled = false;
    loadTurnstile()
      .then((ts) => {
        if (cancelled || !captchaBox.current || captchaId.current) return;
        captchaId.current = ts.render(captchaBox.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action: "admin-login", // ต้องตรงกับ TURNSTILE_LOGIN_ACTION ใน lib/site/turnstile.ts
          language: "th",
          callback: (token: string) => { setCaptcha(token); setCaptchaFailed(false); },
          "expired-callback": () => setCaptcha(""),
          "error-callback": () => { setCaptcha(""); setCaptchaFailed(true); },
        });
      })
      .catch(() => setCaptchaFailed(true));
    return () => {
      cancelled = true;
      const id = captchaId.current;
      captchaId.current = null;
      if (id) turnstileApi()?.remove(id);
    };
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, turnstileToken: captcha }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message ?? "เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง"); // รวม 429 (ล็อกชั่วคราว)
        return;
      }
      // ไปได้เฉพาะหน้าหลังบ้านในเว็บนี้ (กันลิงก์ ?next= พาไปเว็บอื่น)
      router.push(safeNext(params.get("next")));
      router.refresh();
    } catch {
      setError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่");
    } finally {
      setLoading(false);
      // token ใช้ได้ครั้งเดียว → ขอใหม่ทุกครั้งที่กดเข้าสู่ระบบ
      if (captchaId.current) {
        turnstileApi()?.reset(captchaId.current);
        setCaptcha("");
      }
    }
  }

  const inputClass =
    "h-12 w-full rounded-xl border border-[#c4d7d7] bg-white px-4 text-[#10292b] transition-colors " +
    "focus-visible:border-[#008080] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#008080]/30";

  return (
    <main
      className={`${plex.className} grid min-h-dvh grid-rows-[auto_1fr] bg-[#eef5f5] text-[#10292b] md:grid-cols-[5fr_6fr] md:grid-rows-1`}
    >
      <aside
        aria-hidden="true"
        className="relative flex flex-col justify-between gap-8 overflow-hidden bg-gradient-to-br from-[#008080] via-[#066060] to-[#043d3d] p-6 text-white md:p-12"
      >
        {/* ภาพพื้นหลังจาง ๆ จากหน้าเว็บไซต์ */}
        {/* eslint-disable-next-line @next/next/no-img-element -- ภาพตกแต่ง */}
        <img src="/site/img/services-8e94c0c136.jpg" alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.12] mix-blend-luminosity" />
        <div className="relative flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white p-1 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element -- โลโก้บริษัท */}
            <img src="/site/logo-mark.png" alt="" className="h-full w-full object-contain" />
          </span>
          <span className="leading-tight">
            <span className="block font-semibold tracking-wide">Absolute Design and Service</span>
            <span className="block text-sm text-[#b8e3e3]">CNC Machine Specialists</span>
          </span>
        </div>
        <div className="relative">
          <span className="mb-5 block h-1 w-14 rounded-full bg-[#ffd866]" />
          <p className="m-0 text-3xl font-semibold leading-tight tracking-tight md:text-5xl md:leading-[1.25]">
            ระบบจัดการ
            <br />
            หลังบ้าน
          </p>
          <p className="m-0 mt-4 hidden max-w-[32ch] leading-7 text-[#b8e3e3] md:block">
            จัดการเนื้อหาเว็บไซต์ สินค้า ผลงาน และข้อความจากลูกค้า ในที่เดียว
          </p>
        </div>
        <p className="relative m-0 hidden text-sm text-[#8cc5c5] md:block">สำหรับผู้ดูแลระบบที่ได้รับอนุญาตเท่านั้น</p>
      </aside>

      <section className="grid place-items-center px-5 py-8">
        <form
          onSubmit={onSubmit}
          noValidate
          className="flex w-full max-w-sm flex-col rounded-3xl border border-[#d4e3e3] bg-white p-7 shadow-[0_24px_60px_-30px_rgba(6,79,79,0.45)] sm:p-9"
        >
          <h1 className="mb-2 text-2xl font-semibold sm:text-3xl">เข้าสู่ระบบผู้ดูแล</h1>
          <p className="mb-7 leading-relaxed text-[#53696b]">
            ใช้อีเมลและรหัสผ่านที่ได้รับจากทีมงาน
          </p>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#f2b8b5] bg-[#fdecea] px-3.5 py-3 text-sm text-[#b3261e]"
            >
              {error}
            </div>
          )}

          <label htmlFor="email" className="mb-1.5 text-sm font-medium">
            อีเมล
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={`${inputClass} mb-4`}
          />

          <label htmlFor="password" className="mb-1.5 text-sm font-medium">
            รหัสผ่าน
          </label>
          <div className="relative mb-4">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className={`${inputClass} pr-[4.5rem]`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-pressed={showPassword}
              className="absolute right-1.5 top-1.5 h-9 rounded-lg px-3 text-sm font-medium text-[#008080] hover:bg-[#e0f2f2] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#008080]/30"
            >
              {showPassword ? "ซ่อน" : "แสดง"}
            </button>
          </div>

          {TURNSTILE_SITE_KEY && (
            <div className="mb-4">
              <div ref={captchaBox} className="min-h-[65px]" />
              {captchaFailed && (
                <p className="m-0 mt-1 text-sm text-[#b3261e]">โหลดระบบตรวจสอบไม่สำเร็จ กรุณาโหลดหน้าใหม่</p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !email || !password || Boolean(TURNSTILE_SITE_KEY && !captcha)}
            className="mt-2 h-12 rounded-xl bg-[#008080] font-semibold text-white shadow-[0_8px_20px_-10px_rgba(0,128,128,0.8)] transition-colors hover:bg-[#006666] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#008080]/40 disabled:cursor-not-allowed disabled:bg-[#8fc7c7]"
          >
            {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </button>
        </form>
      </section>
    </main>
  );
}