"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { UPLOAD_EXTENSIONS } from "@/lib/control/file-types";

// หลังบ้าน › จัดการไฟล์ — ไฟล์ใน SharePoint / OneDrive ใต้ Root path ของระบบ
// โฟลเดอร์ปัจจุบันอยู่ใน URL (?folder=) กดย้อนกลับของเบราว์เซอร์ได้ · ทุกคำสั่งตรวจสิทธิ์ซ้ำที่ API

type Item = {
  id: string;
  name: string;
  isFolder: boolean;
  size: number | null;
  childCount: number | null;
  mimeType: string | null;
  modifiedAt: string | null;
  webUrl: string | null;
  system: boolean;
};
type Listing = { root: string; folder: string; folderId: string; items: Item[]; can: { create: boolean; edit: boolean; delete: boolean } };
type Notice = { ok: boolean; text: string } | null;
type Dialog =
  | { kind: "mkdir" }
  | { kind: "rename"; item: Item }
  | { kind: "delete"; item: Item }
  | null;

const MAX_UPLOAD = 4 * 1024 * 1024;
const ACCEPT = UPLOAD_EXTENSIONS.map((e) => "." + e).join(",");

const btn =
  "inline-flex h-10 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#008080]/30 disabled:opacity-50";
const btnPrimary = `${btn} bg-[#008080] text-white hover:bg-[#006666]`;
const btnGhost = `${btn} border border-[#c4d7d7] bg-white text-[#10292b] hover:bg-[#f3f9f9]`;
const iconBtn =
  "grid h-8 w-8 place-items-center rounded-md text-[#53696b] transition-colors hover:bg-[#e3efef] hover:text-[#10292b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008080]";
const input =
  "h-11 w-full rounded-lg border border-[#c4d7d7] bg-white px-3.5 text-sm text-[#10292b] focus-visible:border-[#008080] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#008080]/30";

const paths = {
  folder: "M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5v-10Z",
  file: "M7.5 3.5H14l4 4v11a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 18.5v-13a1.5 1.5 0 0 1 1.5-1.5ZM14 3.5V8h4",
  download: "M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14",
  edit: "M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4",
  trash: "M5 7h14M10 11v6M14 11v6M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12M9.5 7V4.5h5V7",
  external: "M14 4h6v6M20 4l-9 9M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10",
  upload: "M12 19.5v-11m0 0L7.5 13M12 8.5l4.5 4.5M5 4.5h14",
  plus: "M12 5v14M5 12h14",
  refresh: "M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z",
} as const;

function Icon({ name, className = "h-[18px] w-[18px]" }: { name: keyof typeof paths; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={paths[name]} />
    </svg>
  );
}

function fmtSize(n: number | null) {
  if (n == null) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
const fmtDate = (s: string | null) =>
  s ? new Date(s).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" }) : "";
const join = (...p: string[]) => p.filter(Boolean).join("/");

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { cache: "no-store", ...init });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.message || "ทำรายการไม่สำเร็จ"), { status: r.status });
  return d as T;
}

export default function FileManager() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const folder = sp.get("folder") ?? "";
  const folderId = sp.get("id") ?? "";

  // โหลดใหม่เมื่อเปลี่ยนโฟลเดอร์หรือกดรีเฟรช (nonce) · ระหว่างโหลดยังแสดงรายการเดิม
  const [nonce, setNonce] = useState(0);
  const key = `${folderId}|${folder}#${nonce}`;
  const [result, setResult] = useState<{ key: string; data: Listing | null; error: { text: string; status?: number } | null } | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    const q = new URLSearchParams({ folder, ...(folderId ? { id: folderId } : {}) });
    api<Listing>(`/api/admin/files?${q}`)
      .then((d) => alive && setResult({ key, data: d, error: null }))
      .catch((e) => {
        if (!alive) return;
        const status = (e as { status?: number }).status;
        // โฟลเดอร์ย่อยหายไป (ถูกลบ/ย้าย/เปลี่ยนชื่อ) → ถอยขึ้นหนึ่งระดับเอง ไม่ต้องกดลองอีกครั้ง
        if (status === 404 && (folder || folderId)) {
          const up = folder.split("/").slice(0, -1).join("/");
          setNotice({ ok: false, text: (e as Error).message });
          router.replace(up ? `${pathname}?folder=${encodeURIComponent(up)}` : pathname);
          return;
        }
        setResult({ key, data: null, error: { text: (e as Error).message, status } });
      });
    return () => {
      alive = false;
    };
  }, [key, folder, folderId, router, pathname]);

  const load = useCallback(() => setNonce((n) => n + 1), []);
  const loading = result?.key !== key;
  const data = result?.data ?? null;
  const loadError = result?.error ?? null;

  // เปิดโฟลเดอร์: id (จากการกดชื่อโฟลเดอร์) ใช้ก่อน path · path ไว้แสดงแถบตำแหน่ง/ย้อนกลับ
  const go = (f: string, id?: string) => {
    setFilter("");
    setNotice(null);
    const q = new URLSearchParams({ ...(f ? { folder: f } : {}), ...(id ? { id } : {}) }).toString();
    router.push(q ? `${pathname}?${q}` : pathname);
  };
  const here = data?.folder ?? folder; // path จริงจาก SharePoint (เมื่อโหลดเสร็จ)

  const crumbs = useMemo(() => {
    const parts = here ? here.split("/") : [];
    return parts.map((name, i) => ({ name, path: parts.slice(0, i + 1).join("/") }));
  }, [here]);

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return (data?.items ?? []).filter((x) => !q || x.name.toLowerCase().includes(q));
  }, [data, filter]);

  async function upload(files: File[]) {
    if (!files.length || !data?.can.create) return;
    setBusy(true);
    setNotice(null);
    const errors: string[] = [];
    let done = 0;
    for (const [i, f] of files.entries()) {
      setProgress(`กำลังอัปโหลด ${i + 1}/${files.length}: ${f.name}`);
      if (f.size > MAX_UPLOAD) {
        errors.push(`${f.name}: ใหญ่เกิน 4MB`);
        continue;
      }
      const body = new FormData();
      body.append("file", f);
      body.append("folder", here);
      body.append("folderId", data.folderId);
      try {
        await api("/api/admin/files", { method: "POST", body });
        done++;
      } catch (e) {
        errors.push((e as Error).message);
      }
    }
    setProgress(null);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
    setNotice(
      errors.length
        ? { ok: false, text: `อัปโหลดสำเร็จ ${done} ไฟล์ · ไม่สำเร็จ ${errors.length} ไฟล์ — ${errors.join(" · ")}` }
        : { ok: true, text: `อัปโหลดสำเร็จ ${done} ไฟล์` },
    );
    load();
  }

  async function submitDialog(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dialog) return;
    const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
    setBusy(true);
    setNotice(null);
    try {
      if (dialog.kind === "mkdir") {
        await api("/api/admin/files/folders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ parent: here, parentId: data?.folderId, name }),
        });
        setNotice({ ok: true, text: `สร้างโฟลเดอร์ "${name}" แล้ว` });
      } else if (dialog.kind === "rename") {
        await api(`/api/admin/files/${encodeURIComponent(dialog.item.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });
        setNotice({ ok: true, text: `เปลี่ยนชื่อเป็น "${name}" แล้ว` });
      } else {
        await api(`/api/admin/files/${encodeURIComponent(dialog.item.id)}`, { method: "DELETE" });
        setNotice({ ok: true, text: `ลบ "${dialog.item.name}" แล้ว (กู้คืนได้จากถังรีไซเคิลของ SharePoint)` });
      }
      setDialog(null);
      load();
    } catch (err) {
      setNotice({ ok: false, text: (err as Error).message });
      setDialog(null);
    } finally {
      setBusy(false);
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (busy) return;
    upload(Array.from(e.dataTransfer.files));
  };

  // ยังไม่เชื่อมต่อ / ยังไม่ตั้ง Root path / ไม่มีสิทธิ์
  if (!data && loadError) {
    const setup = loadError.status === 409;
    return (
      <div role="alert" className="mt-6 rounded-xl border border-[#f1c8c4] bg-[#fdf3f2] p-5 text-sm text-[#7a1f19]">
        <p>{loadError.text}</p>
        <div className="mt-3 flex gap-2">
          {setup && (
            <Link href="/ab-admin/settings/microsoft" className={btnGhost}>
              ไปที่ตั้งค่าระบบ
            </Link>
          )}
          {folder && (
            <button type="button" onClick={() => go("")} className={btnGhost}>
              กลับโฟลเดอร์หลัก
            </button>
          )}
          <button type="button" onClick={load} className={btnGhost}>
            ลองอีกครั้ง
          </button>
        </div>
      </div>
    );
  }

  const can = data?.can ?? { create: false, edit: false, delete: false };

  return (
    <div className="mt-6">
      {/* แถบบน: ที่อยู่ + ปุ่ม */}
      <div className="flex flex-wrap items-center gap-3">
        <nav aria-label="ตำแหน่งโฟลเดอร์" className="flex min-w-0 flex-1 flex-wrap items-center gap-1 text-sm">
          <button type="button" onClick={() => go("")} className="rounded px-1.5 py-1 font-medium text-[#006666] hover:bg-[#e3efef]">
            {data?.root ? `/${data.root}` : "โฟลเดอร์หลัก"}
          </button>
          {crumbs.map((c, i) => (
            <span key={c.path} className="flex items-center gap-1">
              <span className="text-[#8aa0a2]">/</span>
              {i === crumbs.length - 1 ? (
                <span aria-current="page" className="px-1.5 py-1 font-semibold">
                  {c.name}
                </span>
              ) : (
                <button type="button" onClick={() => go(c.path)} className="rounded px-1.5 py-1 text-[#006666] hover:bg-[#e3efef]">
                  {c.name}
                </button>
              )}
            </span>
          ))}
        </nav>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={load} disabled={loading || busy} className={btnGhost} aria-label="รีเฟรช">
            <Icon name="refresh" className={`h-[18px] w-[18px] ${loading ? "animate-spin" : ""}`} />
          </button>
          {can.create && (
            <>
              <button type="button" onClick={() => setDialog({ kind: "mkdir" })} disabled={busy} className={btnGhost}>
                <Icon name="plus" />
                โฟลเดอร์ใหม่
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className={btnPrimary}>
                <Icon name="upload" />
                อัปโหลดไฟล์
              </button>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept={ACCEPT}
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => upload(Array.from(e.target.files ?? []))}
              />
            </>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="ค้นหาในโฟลเดอร์นี้"
          aria-label="ค้นหาในโฟลเดอร์นี้"
          className={`${input} max-w-xs`}
        />
        {can.create && <p className="text-xs text-[#53696b]">ลากไฟล์มาวางในตารางได้ · ไม่เกิน 4MB ต่อไฟล์ · {UPLOAD_EXTENSIONS.join(", ")}</p>}
      </div>

      {(notice || progress) && (
        <p
          role="status"
          className={`mt-4 rounded-lg px-4 py-3 text-sm ${
            progress ? "bg-[#e3efef] text-[#10292b]" : notice?.ok ? "bg-[#e6f4ea] text-[#1e5b2f]" : "bg-[#fdf3f2] text-[#7a1f19]"
          }`}
        >
          {progress ?? notice?.text}
        </p>
      )}

      {/* ตารางไฟล์ (วางไฟล์เพื่ออัปโหลด) */}
      <div
        onDragOver={(e) => {
          if (!can.create) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={can.create ? onDrop : undefined}
        className={`mt-4 overflow-hidden rounded-xl border bg-white ${dragging ? "border-[#008080] ring-4 ring-[#008080]/20" : "border-[#d4e3e3]"}`}
      >
        <table className="w-full text-sm">
          <thead className="bg-[#f3f9f9] text-left text-xs text-[#53696b]">
            <tr>
              <th className="px-4 py-3 font-medium">ชื่อ</th>
              <th className="hidden w-28 px-4 py-3 font-medium sm:table-cell">ขนาด</th>
              <th className="hidden w-48 px-4 py-3 font-medium md:table-cell">แก้ไขล่าสุด</th>
              <th className="w-40 px-4 py-3 text-right font-medium">
                <span className="sr-only">คำสั่ง</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {here && (
              <tr className="border-t border-[#e6eeee]">
                <td colSpan={4} className="px-4 py-2">
                  <button type="button" onClick={() => go(here.split("/").slice(0, -1).join("/"))} className="flex items-center gap-2 text-[#006666] hover:underline">
                    <Icon name="folder" />
                    .. (ขึ้นไปหนึ่งระดับ)
                  </button>
                </td>
              </tr>
            )}
            {loading && !data && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-[#53696b]">
                  กำลังโหลด...
                </td>
              </tr>
            )}
            {data && shown.length === 0 && (
              <tr className="border-t border-[#e6eeee]">
                <td colSpan={4} className="px-4 py-10 text-center text-[#53696b]">
                  {filter ? "ไม่พบรายการที่ค้นหา" : can.create ? "โฟลเดอร์ว่าง — อัปโหลดไฟล์หรือลากไฟล์มาวางที่นี่" : "โฟลเดอร์ว่าง"}
                </td>
              </tr>
            )}
            {shown.map((it) => (
              <tr key={it.id} className={`border-t border-[#e6eeee] hover:bg-[#f7fbfb] ${loading ? "opacity-60" : ""}`}>
                <td className="px-4 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className={it.isFolder ? "text-[#c9a227]" : "text-[#53696b]"}>
                      <Icon name={it.isFolder ? "folder" : "file"} />
                    </span>
                    {it.isFolder ? (
                      <button type="button" onClick={() => go(join(here, it.name), it.id)} className="truncate text-left font-medium hover:text-[#006666] hover:underline">
                        {it.name}
                      </button>
                    ) : (
                      <a href={`/api/admin/files/${encodeURIComponent(it.id)}/download`} className="truncate hover:text-[#006666] hover:underline">
                        {it.name}
                      </a>
                    )}
                    {it.system && (
                      <span title="โฟลเดอร์ที่ระบบใช้เก็บเอกสาร — เปลี่ยนชื่อหรือลบไม่ได้" className="flex shrink-0 items-center gap-1 rounded-full bg-[#e3efef] px-2 py-0.5 text-[11px] text-[#006666]">
                        <Icon name="lock" className="h-3 w-3" />
                        ระบบ
                      </span>
                    )}
                    {it.isFolder && it.childCount != null && <span className="shrink-0 text-xs text-[#8aa0a2]">{it.childCount} รายการ</span>}
                  </div>
                </td>
                <td className="hidden px-4 py-2.5 text-[#53696b] sm:table-cell">{fmtSize(it.size)}</td>
                <td className="hidden px-4 py-2.5 text-[#53696b] md:table-cell">{fmtDate(it.modifiedAt)}</td>
                <td className="px-4 py-2.5">
                  <div className="flex justify-end gap-0.5">
                    {!it.isFolder && (
                      <a href={`/api/admin/files/${encodeURIComponent(it.id)}/download`} className={iconBtn} aria-label={`ดาวน์โหลด ${it.name}`} title="ดาวน์โหลด">
                        <Icon name="download" />
                      </a>
                    )}
                    {it.webUrl && (
                      <a href={it.webUrl} target="_blank" rel="noreferrer" className={iconBtn} aria-label={`เปิด ${it.name} ใน SharePoint`} title="เปิดใน SharePoint">
                        <Icon name="external" />
                      </a>
                    )}
                    {can.edit && !it.system && (
                      <button type="button" onClick={() => setDialog({ kind: "rename", item: it })} disabled={busy} className={iconBtn} aria-label={`เปลี่ยนชื่อ ${it.name}`} title="เปลี่ยนชื่อ">
                        <Icon name="edit" />
                      </button>
                    )}
                    {can.delete && !it.system && (
                      <button
                        type="button"
                        onClick={() => setDialog({ kind: "delete", item: it })}
                        disabled={busy}
                        className={`${iconBtn} hover:!bg-[#fdf3f2] hover:!text-[#b3261e]`}
                        aria-label={`ลบ ${it.name}`}
                        title="ลบ"
                      >
                        <Icon name="trash" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && (
        <p className="mt-3 text-xs text-[#8aa0a2]">
          {data.items.filter((x) => x.isFolder).length} โฟลเดอร์ · {data.items.filter((x) => !x.isFolder).length} ไฟล์
        </p>
      )}

      {/* หน้าต่างยืนยัน: โฟลเดอร์ใหม่ / เปลี่ยนชื่อ / ลบ */}
      {dialog && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#10292b]/40 p-4"
          onKeyDown={(e) => e.key === "Escape" && !busy && setDialog(null)}
          onClick={(e) => e.target === e.currentTarget && !busy && setDialog(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="fm-dialog-title"
            onSubmit={submitDialog}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 id="fm-dialog-title" className="text-lg font-semibold">
              {dialog.kind === "mkdir" ? "สร้างโฟลเดอร์ใหม่" : dialog.kind === "rename" ? "เปลี่ยนชื่อ" : "ยืนยันการลบ"}
            </h2>
            {dialog.kind === "delete" ? (
              <p className="mt-3 text-sm leading-relaxed text-[#53696b]">
                ลบ{dialog.item.isFolder ? "โฟลเดอร์" : "ไฟล์"} <b className="text-[#10292b]">{dialog.item.name}</b>
                {dialog.item.isFolder ? " และทุกไฟล์ข้างใน" : ""}? รายการจะไปอยู่ในถังรีไซเคิลของ SharePoint (กู้คืนได้ภายใน 93 วัน)
                {dialog.item.isFolder ? " — ถ้ามีเอกสารที่ระบบควบคุมบริษัทอ้างถึง ลิงก์ไฟล์เหล่านั้นจะเปิดไม่ได้" : ""}
              </p>
            ) : (
              <label className="mt-4 block text-sm">
                <span className="mb-1.5 block text-[#53696b]">ชื่อ{dialog.kind === "mkdir" ? "โฟลเดอร์" : ""}</span>
                <input
                  name="name"
                  required
                  maxLength={200}
                  autoFocus
                  defaultValue={dialog.kind === "rename" ? dialog.item.name : ""}
                  pattern={'[^/\\\\:*?"<>|#%]*[^/\\\\:*?"<>|#%.]'}
                  title={'ห้ามใช้ / \\ : * ? " < > | # % และห้ามลงท้ายด้วยจุด'}
                  className={input}
                />
              </label>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setDialog(null)} disabled={busy} className={btnGhost}>
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={busy}
                className={dialog.kind === "delete" ? `${btn} bg-[#b3261e] text-white hover:bg-[#8f1e18]` : btnPrimary}
              >
                {busy ? "กำลังทำรายการ..." : dialog.kind === "mkdir" ? "สร้าง" : dialog.kind === "rename" ? "บันทึก" : "ลบ"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
