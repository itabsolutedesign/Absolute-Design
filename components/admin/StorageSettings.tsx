"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { normalizeFolder } from "@/lib/microsoft/folder";
import { ROOT_REQUIRED, STORAGE_KINDS, type StorageKind } from "@/lib/microsoft/storage-paths";

// ฟอร์มตั้งค่าการจัดเก็บข้อมูล (หน้า /ab-admin/settings/storage)
// ไฟล์อยู่ที่ <Root path>/<path ย่อย>/[ปี พ.ศ./[เดือน/]]<ชื่อไฟล์>

type Data = {
  root: string;
  paths: Record<StorageKind, string>;
  byYear: boolean;
  byMonth: boolean;
  autoArchive: boolean;
  connected: boolean;
  rootRequired?: boolean; // เปิดใช้งาน SharePoint / OneDrive อยู่ → Root path ห้ามว่าง
  place: string;
  location: string;
};
type Form = Pick<Data, "root" | "paths" | "byYear" | "byMonth" | "autoArchive">;

const inputBase =
  "h-11 w-full rounded-lg border border-[#c4d7d7] bg-white px-3.5 font-mono text-sm text-[#10292b] placeholder:text-[#8aa0a2] " +
  "focus-visible:border-[#008080] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#008080]/30";
const pick = (d: Data): Form => ({ root: d.root, paths: d.paths, byYear: d.byYear, byMonth: d.byMonth, autoArchive: d.autoArchive });
const yearBE = new Date().getFullYear() + 543;
const monthMM = String(new Date().getMonth() + 1).padStart(2, "0");

function Section({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-[#d4e3e3] py-8 md:grid-cols-[1fr_2fr] md:gap-12">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 max-w-[32ch] text-sm leading-relaxed text-[#53696b]">{desc}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

export default function StorageSettings() {
  const [data, setData] = useState<Data | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/admin/microsoft/storage")
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.message || "โหลดการตั้งค่าไม่สำเร็จ");
        return d as Data;
      })
      .then((d) => {
        setData(d);
        setForm(pick(d));
      })
      .catch((e: Error) => setNotice({ ok: false, text: e.message }));
  }, []);

  if (!form || !data)
    return <p className={`mt-8 text-sm ${notice ? "text-[#b3261e]" : "text-[#53696b]"}`}>{notice?.text ?? "กำลังโหลด..."}</p>;

  const dirty = JSON.stringify(form) !== JSON.stringify(pick(data));
  const clean = (p: string) => normalizeFolder(p) ?? p;
  const full = (sub: string, year: boolean) =>
    "/" +
    [clean(form.root), clean(sub), year && form.byYear ? String(yearBE) : "", year && form.byYear && form.byMonth ? monthMM : ""]
      .filter(Boolean)
      .join("/");
  const setPath = (k: StorageKind, v: string) => {
    setForm((f) => (f ? { ...f, paths: { ...f.paths, [k]: v } } : f));
    setNotice(null);
  };

  const rootMissing = Boolean(data.rootRequired) && !clean(form.root);

  async function save() {
    if (!form) return;
    if (rootMissing) return setNotice({ ok: false, text: ROOT_REQUIRED });
    setBusy(true);
    setNotice(null);
    try {
      const r = await fetch("/api/admin/microsoft/storage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "บันทึกไม่สำเร็จ");
      setData(d as Data);
      setForm(pick(d as Data));
      setNotice({ ok: true, text: "บันทึกการตั้งค่าการจัดเก็บข้อมูลแล้ว" });
    } catch (e) {
      setNotice({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset disabled={busy} className="min-w-0">
      <p
        className={`mt-6 rounded-lg px-4 py-3 text-sm ${data.connected ? "bg-[#e3f4e8] text-[#1b6e3c]" : "bg-[#fff4e0] text-[#7a5300]"}`}
      >
        {data.connected ? (
          <>
            เก็บไฟล์ที่ {data.place}{data.location && ` — ${data.location}`}
            {data.place === "OneDrive" && (
              <span className="mt-1 block text-xs text-[#8c1d18]">
                โหมด OneDrive ใช้สิทธิ์ Files.ReadWrite.All ทั้งองค์กร — แนะนำเปลี่ยนเป็น SharePoint + Sites.Selected
              </span>
            )}
          </>
        ) : (
          <>
            ยังไม่ได้เชื่อมต่อ SharePoint / OneDrive — ระหว่างนี้ไฟล์เก็บในฐานข้อมูล ตั้งค่าได้ที่แท็บ{" "}
            <Link href="/ab-admin/settings/microsoft" className="font-medium underline">ตั้งค่า Key ต่างๆ</Link>
          </>
        )}
      </p>

      <Section
        title="Root path"
        desc={
          data.rootRequired
            ? "โฟลเดอร์หลักในคลังเอกสาร ทุก path ด้านล่างอยู่ใต้โฟลเดอร์นี้ — ต้องกำหนดเมื่อเชื่อมต่อ SharePoint / OneDrive"
            : "โฟลเดอร์หลักในคลังเอกสาร ทุก path ด้านล่างอยู่ใต้โฟลเดอร์นี้ (ต้องกำหนดก่อนใช้งานกับ SharePoint / OneDrive)"
        }
      >
        <label htmlFor="st-root" className="mb-1.5 block text-sm font-medium">
          Root path{data.rootRequired && <span className="text-[#b3261e]"> *</span>}
        </label>
        <input
          id="st-root"
          required={Boolean(data.rootRequired)}
          aria-invalid={rootMissing || undefined}
          aria-describedby="st-root-hint"
          className={inputBase}
          value={form.root}
          onChange={(e) => {
            setForm({ ...form, root: e.target.value });
            setNotice(null);
          }}
          placeholder="เช่น Absolute/Documents"
          autoComplete="off"
          spellCheck={false}
        />
        <p id="st-root-hint" className="mt-1.5 text-sm text-[#53696b]">
          {data.connected ? "ต้องมีโฟลเดอร์นี้อยู่แล้ว ระบบตรวจก่อนบันทึก" : "ระบบตรวจว่ามีโฟลเดอร์นี้จริงเมื่อเชื่อมต่อแล้ว"}
        </p>
        {rootMissing && <p className="mt-1.5 text-sm text-[#b3261e]">{ROOT_REQUIRED}</p>}
      </Section>

      <Section title="Path ย่อยของเอกสาร" desc="ต่อจาก Root path ระบบสร้างโฟลเดอร์ย่อยให้เองตอนบันทึกไฟล์แรก เว้นว่าง = เก็บที่ Root path">
        <ul className="space-y-4">
          {STORAGE_KINDS.map((k) => {
            const isDoc = k.key !== "uploads" && k.key !== "customers";
            return (
              <li key={k.key}>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
                  <label htmlFor={`st-${k.key}`} className="text-sm font-medium">{k.label}</label>
                  {!k.active && <span className="text-xs text-[#8aa0a2]">เตรียมไว้ — ใช้เมื่อมีหน้าพิมพ์เอกสารนี้</span>}
                </div>
                <input
                  id={`st-${k.key}`}
                  className={inputBase}
                  value={form.paths[k.key]}
                  onChange={(e) => setPath(k.key, e.target.value)}
                  placeholder={k.def}
                  autoComplete="off"
                  spellCheck={false}
                />
                <p className="mt-1 break-all font-mono text-xs text-[#53696b]">
                  {full(form.paths[k.key], isDoc)}/{isDoc ? "<เลขที่เอกสาร>.pdf" : k.key === "customers" ? "<รหัสลูกค้า>.jpg" : "<ชื่อไฟล์>"}
                </p>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="ตัวเลือก" desc="ใช้กับเอกสารที่สั่งพิมพ์จากระบบควบคุมบริษัท">
        <div className="space-y-4">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={form.autoArchive}
              onChange={(e) => setForm({ ...form, autoArchive: e.target.checked })}
              className="mt-0.5 h-5 w-5 accent-[#008080]"
            />
            <span>
              <span className="font-medium">บันทึก PDF อัตโนมัติเมื่อสั่งพิมพ์</span>
              <span className="block text-sm text-[#53696b]">ปิด = พิมพ์ได้ตามปกติ แต่ไม่บันทึกไฟล์</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={form.byYear}
              onChange={(e) => setForm({ ...form, byYear: e.target.checked })}
              className="mt-0.5 h-5 w-5 accent-[#008080]"
            />
            <span>
              <span className="font-medium">แยกโฟลเดอร์ตามปี พ.ศ.</span>
              <span className="block text-sm text-[#53696b]">เช่น Quotations/{yearBE}/QT-xxx.pdf</span>
            </span>
          </label>
          <label className={`ml-8 flex items-start gap-3 ${form.byYear ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}>
            <input
              type="checkbox"
              checked={form.byYear && form.byMonth}
              disabled={!form.byYear}
              onChange={(e) => setForm({ ...form, byMonth: e.target.checked })}
              className="mt-0.5 h-5 w-5 accent-[#008080]"
            />
            <span>
              <span className="font-medium">แยกโฟลเดอร์ย่อยตามเดือน (01–12)</span>
              <span className="block text-sm text-[#53696b]">
                เช่น Quotations/{yearBE}/{monthMM}/QT{String(yearBE).slice(2)}
                {monthMM} - 001.pdf · ระบบสร้างโฟลเดอร์ปี/เดือนให้อัตโนมัติ
              </span>
            </span>
          </label>
        </div>
      </Section>

      <div className="flex flex-wrap items-center gap-3 border-t border-[#d4e3e3] pt-6">
        <button
          type="button"
          onClick={save}
          disabled={!dirty}
          className="h-11 rounded-lg bg-[#008080] px-6 font-semibold text-white hover:bg-[#006666] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#008080]/40 disabled:cursor-not-allowed disabled:bg-[#8fc7c7]"
        >
          {busy ? "กำลังบันทึก..." : "บันทึกการตั้งค่า"}
        </button>
        <button
          type="button"
          disabled={!dirty}
          onClick={() => setForm(pick(data))}
          className="h-11 rounded-lg border border-[#c4d7d7] bg-white px-5 font-medium hover:bg-[#f3f9f9] disabled:cursor-not-allowed disabled:opacity-50"
        >
          ยกเลิกการแก้ไข
        </button>
        {notice && (
          <p role="status" className={`text-sm ${notice.ok ? "text-[#1b6e3c]" : "text-[#b3261e]"}`}>
            {notice.text}
          </p>
        )}
      </div>
    </fieldset>
  );
}
