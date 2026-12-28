"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { adminFont as plex } from "@/components/admin/font";
import { ImageInput } from "./PageEditor";
import { WORK_CATEGORIES, parseWorkInput, slugifyWork, type Work, type WorkCategory, type WorkPhoto, type WorkVideo } from "@/lib/works";

// จัดการผลงาน (Portfolio) ที่แสดงในหน้า "ผลงานของเรา"


type Form = Omit<Work, "id" | "createdAt" | "updatedAt" | "sortOrder" | "homeOrder"> & { sortOrder: string; homeOrder: string; slugTouched: boolean };

const blank: Form = {
  slug: "",
  slugTouched: false,
  category: "upgrade",
  title: "",
  titleEn: "",
  description: "",
  descriptionEn: "",
  outcome: "",
  outcomeEn: "",
  machine: "",
  machineEn: "",
  coverUrl: "",
  beforeUrl: "",
  afterUrl: "",
  photos: [],
  videos: [],
  isPublished: true,
  sortOrder: "0",
  showOnHome: false,
  homeOrder: "0",
};

const inputCls =
  "w-full rounded-lg border border-[#c4d7d7] bg-white px-3 py-2 text-[15px] text-[#10292b] placeholder:text-[#8aa0a2] " +
  "focus-visible:border-[#008080] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#008080]/30";
const btn =
  "h-9 rounded-lg border border-[#c4d7d7] bg-white px-3 text-sm font-medium text-[#10292b] hover:bg-[#f3f9f9] disabled:opacity-40 " +
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#008080]/30";

const catLabel = (c: WorkCategory) => WORK_CATEGORIES.find((x) => x.value === c)?.label ?? c;

async function fetchWorks(): Promise<Work[]> {
  const res = await fetch("/api/admin/works");
  if (!res.ok) throw new Error("load failed");
  return res.json();
}

function Pair({ label, th, en, onTh, onEn, multi, id }: { label: string; th: string; en: string; onTh: (v: string) => void; onEn: (v: string) => void; multi?: boolean; id: string }) {
  const El = multi ? "textarea" : "input";
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="flex flex-col">
          <label htmlFor={`${id}-th`} className="mb-1 text-xs uppercase tracking-wide text-[#53696b]">ไทย</label>
          <El id={`${id}-th`} className={inputCls} rows={multi ? 5 : undefined} value={th} onChange={(e) => onTh(e.target.value)} />
        </div>
        <div className="flex flex-col">
          <label htmlFor={`${id}-en`} className="mb-1 text-xs uppercase tracking-wide text-[#53696b]">English</label>
          <El id={`${id}-en`} lang="en" className={inputCls} rows={multi ? 5 : undefined} placeholder="ว่างไว้ = แสดงภาษาไทย" value={en} onChange={(e) => onEn(e.target.value)} />
        </div>
      </div>
    </div>
  );
}

export default function WorksManager() {
  const [works, setWorks] = useState<Work[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [cat, setCat] = useState<"all" | WorkCategory>("all");
  const [editing, setEditing] = useState<Work | "new" | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);

  async function load() {
    try {
      setWorks(await fetchWorks());
    } catch {
      setNotice({ ok: false, text: "โหลดรายการผลงานไม่สำเร็จ" });
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    fetchWorks()
      .then(setWorks)
      .catch(() => setNotice({ ok: false, text: "โหลดรายการผลงานไม่สำเร็จ" }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!editing) return;
    titleRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !saving && setEditing(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, saving]);

  const filtered = useMemo(() => works.filter((w) => cat === "all" || w.category === cat), [works, cat]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => {
      const next = { ...f, [k]: v };
      if ((k === "title" || k === "titleEn") && !f.slugTouched) next.slug = slugifyWork(next.titleEn || next.title);
      return next;
    });
    setFormError("");
  };

  function openNew() {
    setForm({ ...blank, category: cat === "all" ? "upgrade" : cat });
    setFormError("");
    setEditing("new");
  }
  function openEdit(w: Work) {
    setForm({ ...w, sortOrder: String(w.sortOrder), homeOrder: String(w.homeOrder), slugTouched: true });
    setFormError("");
    setEditing(w);
  }

  const setPhoto = (i: number, p: Partial<WorkPhoto>) => set("photos", form.photos.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const movePhoto = (i: number, d: number) => {
    const next = [...form.photos];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    set("photos", next);
  };

  const setVideo = (i: number, v: Partial<WorkVideo>) => set("videos", form.videos.map((x, j) => (j === i ? { ...x, ...v } : x)));
  const moveVideo = (i: number, d: number) => {
    const next = [...form.videos];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    set("videos", next);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const check = parseWorkInput({ ...form, sortOrder: Number(form.sortOrder || 0), homeOrder: Number(form.homeOrder || 0) });
    if (!check.ok) return setFormError(check.message);
    setSaving(true);
    try {
      const isNew = editing === "new";
      const res = await fetch(isNew ? "/api/admin/works" : `/api/admin/works/${(editing as Work).id}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(check.data),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setFormError(data.message ?? "บันทึกไม่สำเร็จ");
      await load();
      setEditing(null);
      setNotice({ ok: true, text: isNew ? `เพิ่มผลงาน "${check.data.title}" แล้ว` : "บันทึกการเปลี่ยนแปลงแล้ว" });
    } catch {
      setFormError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setSaving(false);
    }
  }

  async function remove(w: Work) {
    if (!window.confirm(`ลบผลงาน "${w.title}"? การลบย้อนกลับไม่ได้`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/works/${w.id}`, { method: "DELETE" });
      if (!res.ok) return setFormError("ลบไม่สำเร็จ");
      await load();
      setEditing(null);
      setNotice({ ok: true, text: `ลบ "${w.title}" แล้ว` });
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(w: Work) {
    const res = await fetch(`/api/admin/works/${w.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !w.isPublished }),
    });
    if (res.ok) {
      const updated: Work = await res.json();
      setWorks((l) => l.map((x) => (x.id === w.id ? updated : x)));
    } else {
      const data = await res.json().catch(() => null);
      setNotice({ ok: false, text: data?.message || "เปลี่ยนสถานะไม่สำเร็จ" });
    }
  }

  return (
    <main className={`${plex.className} min-h-dvh text-[#10292b]`}>
      <div className="mx-auto max-w-6xl px-5 pb-16 pt-8 md:px-8 md:pt-10">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-[#53696b]">เนื้อหาเว็บไซต์</p>
            <h1 className="text-3xl font-semibold">รายการผลงาน</h1>
            <p className="mt-2 text-[#53696b]">
              {loading ? "กำลังโหลด..." : `ทั้งหมด ${works.length} ผลงาน เผยแพร่ ${works.filter((w) => w.isPublished).length}`}
            </p>
          </div>
          <button type="button" onClick={openNew} className="h-11 rounded-lg bg-[#008080] px-5 font-semibold text-white hover:bg-[#006666] shadow-[0_6px_16px_-8px_rgba(0,128,128,0.7)]">
            เพิ่มผลงาน
          </button>
        </header>

        {notice && (
          <div role="status" className={`mb-4 rounded-lg border px-3.5 py-3 text-sm ${notice.ok ? "border-[#b9e2c8] bg-[#ddf3e5] text-[#1b6e3c]" : "border-[#f2b8b5] bg-[#fdecea] text-[#b3261e]"}`}>
            {notice.text}
          </div>
        )}

        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="กรองตามหมวด">
          {[{ value: "all" as const, label: "ทุกหมวด" }, ...WORK_CATEGORIES].map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={cat === c.value}
              onClick={() => setCat(c.value)}
              className={`h-10 rounded-lg border px-4 text-sm font-medium ${cat === c.value ? "border-[#008080] bg-[#008080] text-white" : "border-[#c4d7d7] bg-white hover:bg-[#f3f9f9]"}`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((w) => (
            <article key={w.id} className={`overflow-hidden rounded-2xl border border-[#d4e3e3] bg-white shadow-[0_1px_3px_rgba(16,41,43,0.06)] ${w.isPublished ? "" : "opacity-70"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- รูปปกผลงาน */}
              <img src={w.coverUrl} alt="" className="h-44 w-full bg-[#eef5f5] object-contain" />
              <div className="p-4">
                <p className="text-xs font-medium text-[#008080]">
                  {catLabel(w.category)}
                  {w.showOnHome && <span className="ml-2 rounded bg-[#fff4d6] px-1.5 py-0.5 text-[#7a5300]">หน้าแรก #{w.homeOrder}</span>}
                </p>
                <h2 className="mt-1 font-semibold leading-snug">{w.title}</h2>
                {w.titleEn ? <p className="mt-0.5 text-sm text-[#53696b]" lang="en">{w.titleEn}</p> : <p className="mt-0.5 text-sm text-[#7a5300]">ยังไม่มีภาษาอังกฤษ</p>}
                <div className="mt-4 flex items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" role="switch" checked={w.isPublished} onChange={() => togglePublish(w)} className="h-5 w-5 accent-[#008080]" aria-label={`เผยแพร่ ${w.title}`} />
                    {w.isPublished ? "เผยแพร่" : "ซ่อน"}
                  </label>
                  <div className="flex gap-2">
                    {/* ร่าง: เปิดหน้าดูตัวอย่าง (เห็นเฉพาะผู้ดูแล) · เผยแพร่แล้ว: เปิดหน้าจริง */}
                    <a
                      href={w.isPublished ? `/th/portfolio/${w.slug}` : `/th/portfolio/preview/${w.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className={`${btn} inline-flex items-center`}
                    >
                      {w.isPublished ? "ดู ↗" : "ดูตัวอย่าง ↗"}
                    </a>
                    <button type="button" className={btn} onClick={() => openEdit(w)}>แก้ไข</button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
        {!loading && filtered.length === 0 && <p className="py-12 text-center text-[#53696b]">ยังไม่มีผลงานในหมวดนี้</p>}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50">
          <button type="button" aria-label="ปิดหน้าต่าง" onClick={() => !saving && setEditing(null)} className="absolute inset-0 bg-black/50" />
          <form onSubmit={submit} noValidate role="dialog" aria-modal="true" aria-labelledby="work-title" className={`${plex.className} absolute inset-y-0 right-0 flex w-full max-w-3xl flex-col bg-white`}>
            <div className="flex items-center justify-between border-b border-[#d4e3e3] px-6 py-4">
              <h2 id="work-title" className="text-xl font-semibold">{editing === "new" ? "เพิ่มผลงาน" : "แก้ไขผลงาน"}</h2>
              <button type="button" onClick={() => !saving && setEditing(null)} className="h-9 rounded-lg px-3 text-sm text-[#53696b] hover:bg-[#eef5f5]">ปิด</button>
            </div>
            <div className="grid flex-1 content-start gap-6 overflow-y-auto px-6 py-6">
              {formError && <div role="alert" className="rounded-lg border border-[#f2b8b5] bg-[#fdecea] px-3.5 py-3 text-sm text-[#b3261e]">{formError}</div>}

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="flex flex-col">
                  <label htmlFor="w-cat" className="mb-1.5 text-sm font-medium">หมวดงาน</label>
                  <select id="w-cat" className={inputCls} value={form.category} onChange={(e) => set("category", e.target.value as WorkCategory)}>
                    {WORK_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div className="flex flex-col">
                  <label htmlFor="w-slug" className="mb-1.5 text-sm font-medium">ลิงก์ (slug)</label>
                  <input id="w-slug" className={inputCls} value={form.slug} onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value, slugTouched: true }))} />
                </div>
                <div className="flex flex-col">
                  <label htmlFor="w-order" className="mb-1.5 text-sm font-medium">ลำดับ (น้อย = แสดงก่อน)</label>
                  <input id="w-order" type="number" step="1" className={inputCls} value={form.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} />
                </div>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-3">
                <input type="checkbox" role="switch" checked={form.isPublished} onChange={(e) => set("isPublished", e.target.checked)} className="h-5 w-5 accent-[#008080]" />
                <span className="text-sm font-medium">เผยแพร่บนเว็บไซต์</span>
              </label>
              <div className="flex flex-wrap items-end gap-4">
                <label className="inline-flex cursor-pointer items-center gap-3">
                  <input type="checkbox" role="switch" checked={form.showOnHome} onChange={(e) => set("showOnHome", e.target.checked)} className="h-5 w-5 accent-[#008080]" />
                  <span className="text-sm font-medium">แสดงในแกลเลอรีหน้าแรก</span>
                </label>
                {form.showOnHome && (
                  <label className="flex flex-col text-sm font-medium">
                    ลำดับในหน้าแรก (น้อย = แสดงก่อน)
                    <input type="number" step="1" className={`${inputCls} mt-1 w-40`} value={form.homeOrder} onChange={(e) => set("homeOrder", e.target.value)} />
                  </label>
                )}
              </div>
              <p className="-mt-2 text-xs text-[#53696b]">หน้าแรกแสดงเฉพาะผลงานที่เผยแพร่และเลือกไว้ · ซ่อนผลงาน = หายจากหน้าแรกด้วย</p>

              <div>
                <p className="mb-1.5 text-sm font-medium">ชื่อผลงาน</p>
                <p className="mb-2 text-xs text-[#53696b]">ขึ้นบรรทัดใหม่ได้ (Enter) เพื่อแบ่งหัวข้อเป็นหลายบรรทัดในหน้ารายละเอียด</p>
                <div className="grid gap-3 md:grid-cols-2">
                  <textarea ref={titleRef} aria-label="ชื่อผลงาน (ไทย)" rows={2} className={inputCls} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="ไทย" />
                  <textarea aria-label="ชื่อผลงาน (English)" lang="en" rows={2} className={inputCls} value={form.titleEn} onChange={(e) => set("titleEn", e.target.value)} placeholder="English (ว่างไว้ = แสดงภาษาไทย)" />
                </div>
              </div>
              <Pair id="w-desc" label="รายละเอียดงาน" th={form.description} en={form.descriptionEn} onTh={(v) => set("description", v)} onEn={(v) => set("descriptionEn", v)} multi />
              <Pair id="w-outcome" label="ผลการดำเนินงาน (ไม่บังคับ)" th={form.outcome} en={form.outcomeEn} onTh={(v) => set("outcome", v)} onEn={(v) => set("outcomeEn", v)} />
              <Pair id="w-machine" label="เครื่องจักร / อุปกรณ์ (ไม่บังคับ)" th={form.machine} en={form.machineEn} onTh={(v) => set("machine", v)} onEn={(v) => set("machineEn", v)} />

              <section className="grid gap-4 border-t border-[#d4e3e3] pt-6">
                <h3 className="font-semibold">รูปภาพ</h3>
                <div>
                  <p className="mb-1.5 text-sm font-medium">รูปปก (แสดงในหน้ารายการ ว่างไว้ = ใช้รูปแรก)</p>
                  <ImageInput id="w-cover" value={form.coverUrl} def="" onChange={(v) => set("coverUrl", v)} />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="mb-1.5 text-sm font-medium">รูปก่อนปรับปรุง (ไม่บังคับ)</p>
                    <ImageInput id="w-before" value={form.beforeUrl} def="" onChange={(v) => set("beforeUrl", v)} />
                  </div>
                  <div>
                    <p className="mb-1.5 text-sm font-medium">รูปหลังปรับปรุง (ไม่บังคับ)</p>
                    <ImageInput id="w-after" value={form.afterUrl} def="" onChange={(v) => set("afterUrl", v)} />
                  </div>
                </div>
                <p className="text-xs text-[#53696b]">ใส่ทั้งรูปก่อนและหลัง หน้ารายละเอียดจะมีแถบเลื่อนเทียบภาพ</p>

                <div>
                  <p className="mb-2 text-sm font-medium">รูปผลงานเพิ่มเติม</p>
                  <div className="grid gap-3">
                    {form.photos.map((p, i) => (
                      <div key={i} className="rounded-lg border border-[#d4e3e3] bg-[#f6fbfb] p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <span className="text-sm font-medium text-[#3d5456]">รูป {i + 1}</span>
                          <div className="flex gap-1.5">
                            <button type="button" className={btn} disabled={i === 0} onClick={() => movePhoto(i, -1)} aria-label="เลื่อนขึ้น">↑</button>
                            <button type="button" className={btn} disabled={i === form.photos.length - 1} onClick={() => movePhoto(i, 1)} aria-label="เลื่อนลง">↓</button>
                            <button type="button" className={`${btn} text-[#b3261e]`} onClick={() => set("photos", form.photos.filter((_, j) => j !== i))}>ลบ</button>
                          </div>
                        </div>
                        <ImageInput id={`w-photo-${i}`} value={p.src} def="" onChange={(v) => setPhoto(i, { src: v })} />
                        <div className="mt-3 grid gap-3 md:grid-cols-2">
                          <input aria-label={`คำอธิบายรูป ${i + 1} (ไทย)`} className={inputCls} placeholder="คำอธิบายรูป (ไทย)" value={p.caption} onChange={(e) => setPhoto(i, { caption: e.target.value })} />
                          <input aria-label={`คำอธิบายรูป ${i + 1} (English)`} lang="en" className={inputCls} placeholder="Caption (English)" value={p.captionEn} onChange={(e) => setPhoto(i, { captionEn: e.target.value })} />
                        </div>
                      </div>
                    ))}
                  </div>
                  {form.photos.length < 30 && (
                    <button type="button" className={`${btn} mt-3 h-10 px-4 text-[#008080]`} onClick={() => set("photos", [...form.photos, { src: "", caption: "", captionEn: "" }])}>
                      + เพิ่มรูป
                    </button>
                  )}
                </div>

                <div>
                  <p className="mb-1 text-sm font-medium">คลิปวิดีโอ</p>
                  <p className="mb-2 text-xs text-[#53696b]">
                    คลิปแรกใช้ในแกลเลอรีหน้าผลงาน: เล่น <b>คลิปพรีวิว</b> แบบปิดเสียงทีละคลิป และใช้ <b>รูปปกคลิป</b> จนกว่าคลิปจะพร้อม ·
                    หน้ารายละเอียดเปิด <b>คลิปเต็ม</b> พร้อมปุ่มควบคุม · ใส่ลิงก์ไฟล์ในเว็บ (/site/... หรือ /media/...) หรือ https · แนะนำ MP4 (H.264)
                  </p>
                  <div className="grid gap-3">
                    {form.videos.map((v, i) => (
                      <div key={i} className="rounded-lg border border-[#d4e3e3] bg-[#f6fbfb] p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <span className="text-sm font-medium text-[#3d5456]">คลิป {i + 1}</span>
                          <div className="flex gap-1.5">
                            <button type="button" className={btn} disabled={i === 0} onClick={() => moveVideo(i, -1)} aria-label="เลื่อนขึ้น">↑</button>
                            <button type="button" className={btn} disabled={i === form.videos.length - 1} onClick={() => moveVideo(i, 1)} aria-label="เลื่อนลง">↓</button>
                            <button type="button" className={`${btn} text-[#b3261e]`} onClick={() => set("videos", form.videos.filter((_, j) => j !== i))}>ลบ</button>
                          </div>
                        </div>
                        <div className="grid gap-3">
                          <label className="text-xs font-medium text-[#3d5456]">
                            คลิปเต็ม (หน้ารายละเอียด) *
                            <input className={`${inputCls} mt-1`} placeholder="/site/works/xxx-full.mp4" value={v.src} onChange={(e) => setVideo(i, { src: e.target.value })} />
                          </label>
                          <label className="text-xs font-medium text-[#3d5456]">
                            คลิปพรีวิวสั้น (แกลเลอรี) — ว่างไว้ = แกลเลอรีแสดงรูปปกอย่างเดียว ไม่ใช้คลิปเต็มแทน
                            <input className={`${inputCls} mt-1`} placeholder="/site/works/xxx-preview.mp4" value={v.preview} onChange={(e) => setVideo(i, { preview: e.target.value })} />
                          </label>
                          <div>
                            <p className="mb-1 text-xs font-medium text-[#3d5456]">รูปปกคลิป (poster)</p>
                            <ImageInput id={`w-poster-${i}`} value={v.poster} def="" onChange={(x) => setVideo(i, { poster: x })} />
                          </div>
                          <div className="grid gap-3 md:grid-cols-2">
                            <input aria-label={`คำอธิบายคลิป ${i + 1} (ไทย)`} className={inputCls} placeholder="คำอธิบายคลิป (ไทย)" value={v.caption} onChange={(e) => setVideo(i, { caption: e.target.value })} />
                            <input aria-label={`คำอธิบายคลิป ${i + 1} (English)`} lang="en" className={inputCls} placeholder="Caption (English)" value={v.captionEn} onChange={(e) => setVideo(i, { captionEn: e.target.value })} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  {form.videos.length < 12 && (
                    <button type="button" className={`${btn} mt-3 h-10 px-4 text-[#008080]`} onClick={() => set("videos", [...form.videos, { src: "", preview: "", poster: "", caption: "", captionEn: "" }])}>
                      + เพิ่มคลิป
                    </button>
                  )}
                </div>
              </section>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-[#d4e3e3] px-6 py-4">
              {editing !== "new" ? (
                <button type="button" onClick={() => remove(editing)} disabled={saving} className="h-11 rounded-lg px-4 text-[#b3261e] hover:bg-[#fdecea] disabled:opacity-50">ลบผลงาน</button>
              ) : <span />}
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditing(null)} disabled={saving} className="h-11 rounded-lg border border-[#c4d7d7] px-5 font-medium hover:bg-[#f3f9f9] disabled:opacity-50">ยกเลิก</button>
                <button type="submit" disabled={saving} className="h-11 rounded-lg bg-[#008080] px-6 font-semibold text-white hover:bg-[#006666] shadow-[0_6px_16px_-8px_rgba(0,128,128,0.7)] disabled:bg-[#8fc7c7]">{saving ? "กำลังบันทึก..." : "บันทึก"}</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
