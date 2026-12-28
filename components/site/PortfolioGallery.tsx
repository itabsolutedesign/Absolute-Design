"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PublicWork } from "@/lib/site/works";
import { FILTER_CATEGORIES, type WorkCategory } from "@/lib/works";

// แกลเลอรีผลงานตาม Demo V148 (homepage-trial-v148/app.js + original-trial.css)
// · รูปและคลิปรวมเป็นชุดลดหลั่นชุดเดียว ครั้งละ 6 รายการ (มือถือ ≤ 640px = แถบเลื่อนแนวนอนทีละการ์ด)
// · ปุ่ม < > อยู่ขอบซ้าย–ขวาของชุดภาพ ไม่แสดงตัวเลขจำนวน/ลำดับชุด
// · ปุ่มหมวด 6 ปุ่ม (งานทั้งหมด + 5 หมวด) อยู่ใต้แกลเลอรี ไทย–อังกฤษใช้ชุดงานเดียวกัน
// · คลิปพรีวิว muted + playsinline เล่นทีละคลิป จบแล้วเล่นคลิปถัดไป หยุดเมื่อพ้นจอ/เปลี่ยนแท็บ
// · จำหมวดไว้ใน URL (?category=) ให้กลับจากหน้ารายละเอียดแล้วอยู่หมวดเดิม

export type GalleryTexts = {
  catAll: string;
  catOnsite: string;
  catMechanical: string;
  catUpgrade: string;
  catRepair: string;
  catInspection: string;
  chooseCategory: string;
  galleryLabel: string;
  viewWork: string;
  empty: string;
  previous: string;
  next: string;
  pauseVideos: string;
  playVideos: string;
};

type Filter = "all" | (typeof FILTER_CATEGORIES)[number];
const FILTERS: Filter[] = ["all", ...FILTER_CATEGORIES];
const FILTER_TEXT: Record<Filter, keyof GalleryTexts> = {
  all: "catAll",
  onsite: "catOnsite",
  mechanical: "catMechanical",
  upgrade: "catUpgrade",
  repair: "catRepair",
  inspection: "catInspection",
};
const isFilter = (v: string | null): v is Filter => !!v && (FILTERS as string[]).includes(v);

const PAGE = 6;
const MOBILE = "(max-width: 640px)";

type Card = { slug: string; title: string; category: WorkCategory; video: boolean; image: string; preview: string };

// ลำดับเดียวกับ Demo: สลับคลิป/รูปตามแบบ v p p v v p (ภาพหลักขนาดใหญ่เป็นคลิป)
function interleave(cards: Card[]) {
  const videos = cards.filter((c) => c.video);
  const photos = cards.filter((c) => !c.video);
  const out: Card[] = [];
  let vi = 0;
  let pi = 0;
  while (vi < videos.length || pi < photos.length) {
    for (const kind of ["v", "p", "p", "v", "v", "p"]) {
      const c = kind === "v" ? videos[vi++] : photos[pi++];
      if (c) out.push(c);
    }
  }
  return out;
}

// filters = false: แกลเลอรีหน้าแรก (ไม่มีปุ่มหมวด) — รูปแบบและการเล่นคลิปเหมือนหน้าผลงาน
export default function PortfolioGallery({
  works,
  t,
  base,
  filters = true,
}: {
  works: PublicWork[];
  t: GalleryTexts;
  base: string;
  filters?: boolean;
}) {
  const all = useMemo(
    () =>
      interleave(
        works
          .map((w): Card | null => {
            const v = w.videos.find((x) => x.preview || x.poster);
            const image = (v ? v.poster || w.coverUrl : w.coverUrl) || w.photos[0]?.src || "";
            if (!image) return null;
            return { slug: w.slug, title: w.title, category: w.category, video: !!v?.preview, image, preview: v?.preview ?? "" };
          })
          .filter((c): c is Card => c !== null)
      ),
    [works]
  );

  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(0);
  const [mobile, setMobile] = useState(false);
  const [paused, setPaused] = useState(false);
  const [mobileIndex, setMobileIndex] = useState(0);
  const grid = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLVideoElement | null>(null);
  const userBrowsing = useRef(false);
  const raf = useRef(0);

  // ค่าเริ่มต้นที่อ่านได้เฉพาะฝั่งเบราว์เซอร์: หมวดจาก URL, ขนาดจอ, การตั้งค่าลดการเคลื่อนไหว
  useEffect(() => {
    const cat = filters ? new URLSearchParams(window.location.search).get("category") : null;
    const mq = window.matchMedia(MOBILE);
    /* eslint-disable react-hooks/set-state-in-effect -- ค่าเริ่มต้นจากเบราว์เซอร์ */
    if (isFilter(cat)) setFilter(cat);
    setMobile(mq.matches);
    setPaused(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    /* eslint-enable react-hooks/set-state-in-effect */
    const onChange = () => {
      setMobile(mq.matches);
      setPage(0);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [filters]);

  const ordered = useMemo(() => (filter === "all" ? all : all.filter((c) => c.category === filter)), [all, filter]);
  const pages = Math.max(1, Math.ceil(ordered.length / PAGE));
  const current = Math.min(page, pages - 1);
  const visible = useMemo(() => (mobile ? ordered : ordered.slice(current * PAGE, current * PAGE + PAGE)), [ordered, mobile, current]);
  const showNav = mobile ? ordered.length > 1 : ordered.length > PAGE;
  const prevDisabled = mobile ? mobileIndex === 0 : current === 0;
  const nextDisabled = mobile ? mobileIndex >= visible.length - 1 : current >= pages - 1;

  // เล่นคลิปทีละตัว (ตรรกะเดียวกับ update() ใน Demo)
  const update = useCallback(() => {
    raf.current = 0;
    const g = grid.current;
    if (!g) return;
    const cards = [...g.children] as HTMLElement[];
    if (mobile && cards.length) {
      const w = cards[0].getBoundingClientRect().width + 14;
      setMobileIndex(Math.max(0, Math.min(cards.length - 1, Math.round(g.scrollLeft / w))));
    }
    const r = g.getBoundingClientRect();
    const clips = [...g.querySelectorAll("video")];
    const galleryVisible = r.bottom > 96 && r.top < window.innerHeight;
    const inView = (v: HTMLVideoElement) => {
      const c = v.getBoundingClientRect();
      return c.bottom > 96 && c.top < window.innerHeight && c.right > Math.max(r.left, 0) && c.left < Math.min(r.right, window.innerWidth);
    };
    let a = active.current;
    if (!a || !a.isConnected || (mobile && userBrowsing.current && !inView(a))) a = clips.find(inView) ?? null;
    active.current = a;
    const idx = a ? clips.indexOf(a) : 0;
    // โหลดล่วงหน้าเฉพาะคลิปปัจจุบันและถัดไป (ไม่โหลดทุกคลิปพร้อมกัน)
    for (const off of [0, 1]) {
      const up = clips[(Math.max(0, idx) + off) % Math.max(1, clips.length)];
      if (up && !up.getAttribute("src") && up.dataset.src) {
        up.preload = "auto";
        up.src = up.dataset.src;
        up.load();
      }
    }
    for (const v of clips) {
      const wanted = v === a && (!mobile || !userBrowsing.current || inView(v)) && !paused && !document.hidden && galleryVisible;
      v.dataset.wanted = String(wanted);
      if (!wanted) {
        if (!v.paused) v.pause();
        v.parentElement?.classList.remove("playing");
        continue;
      }
      if (!v.getAttribute("src") && v.dataset.src) v.src = v.dataset.src;
      v.muted = true;
      if (v.paused && v.dataset.pending !== "1") {
        v.dataset.pending = "1";
        v.play()
          .then(() => {
            if (v === active.current && v.dataset.wanted === "true" && v.isConnected && !document.hidden) v.parentElement?.classList.add("playing");
            else v.pause();
          })
          .catch(() => {}) // อุปกรณ์ปฏิเสธ autoplay → แสดงรูปปกต่อ ลิงก์ยังใช้ได้
          .finally(() => {
            delete v.dataset.pending;
          });
      }
    }
  }, [mobile, paused]);

  const schedule = useCallback(() => {
    if (!raf.current) raf.current = requestAnimationFrame(update);
  }, [update]);

  // ชุดภาพเปลี่ยน → เริ่มเลือกคลิปใหม่
  useEffect(() => {
    active.current = null;
    schedule();
  }, [visible, schedule]);

  useEffect(() => {
    const onVis = () => schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", onVis);
      if (raf.current) cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, [schedule]);

  // คลิปจบ → เล่นคลิปถัดไปในชุดที่กำลังแสดง
  function onEnded(e: React.SyntheticEvent<HTMLVideoElement>) {
    const v = e.currentTarget;
    if (active.current !== v || !grid.current) return;
    const list = [...grid.current.querySelectorAll("video")];
    const nextClip = list[(list.indexOf(v) + 1) % list.length] ?? null;
    v.parentElement?.classList.remove("playing");
    active.current = nextClip;
    if (nextClip) {
      nextClip.currentTime = 0;
      if (mobile && !userBrowsing.current) nextClip.closest("a")?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
    schedule();
  }

  function browse() {
    userBrowsing.current = true;
    schedule();
  }

  function step(dir: -1 | 1) {
    userBrowsing.current = true;
    if (mobile) grid.current?.scrollBy({ left: dir * (grid.current.clientWidth + 14), behavior: "smooth" });
    else setPage(Math.max(0, Math.min(pages - 1, current + dir)));
  }

  function choose(f: Filter) {
    setFilter(f);
    setPage(0);
    setMobileIndex(0);
    if (grid.current) grid.current.scrollLeft = 0;
    const q = new URLSearchParams(window.location.search);
    if (f === "all") q.delete("category");
    else q.set("category", f);
    const qs = q.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }

  const query = filter === "all" ? "" : `?category=${filter}`;

  return (
    <section className="ads-trial-gallery" id="works" aria-label={t.galleryLabel}>
      <div className="ads-gallery-inner">
        <button
          type="button"
          className="motion ads-motion-access"
          aria-pressed={paused}
          onClick={() => {
            setPaused((p) => !p);
            active.current = null;
          }}
        >
          {paused ? t.playVideos : t.pauseVideos}
        </button>
        <div
          className="work-grid"
          id="ads-work-grid"
          ref={grid}
          data-count={visible.length}
          onScroll={schedule}
          onPointerDown={browse}
          onTouchStart={browse}
          onWheel={browse}
          onKeyDown={browse}
        >
          {visible.map((c, i) => (
            <Link
              key={c.slug}
              className={`ads-work-card ${c.video ? "is-video" : "is-photo"}`}
              href={`${base}/${encodeURIComponent(c.slug)}${query}`}
              aria-label={`${t.viewWork} ${c.title}`}
            >
              <div className="media">
                {/* eslint-disable-next-line @next/next/no-img-element -- รูปผลงานจากหลังบ้าน */}
                <img src={c.image} alt={c.title} loading={i > 2 ? "lazy" : undefined} />
                {c.video && (
                  <>
                    <video muted playsInline preload="metadata" data-src={c.preview} poster={c.image} aria-hidden="true" onEnded={onEnded} />
                    <span className="tag">▶</span>
                  </>
                )}
                <span className="arrow" aria-hidden="true">
                  ↗
                </span>
              </div>
              <div className="caption">
                <h3>{c.title}</h3>
              </div>
            </Link>
          ))}
        </div>
        {ordered.length === 0 && <p className="ads-gallery-empty">{t.empty}</p>}
        {showNav && (
          <div className="ads-gallery-bottom">
            <div className="mobile-controls">
              <button type="button" id="previous" aria-label={t.previous} disabled={prevDisabled} onClick={() => step(-1)}>
                &lt;
              </button>
              <button type="button" id="next" aria-label={t.next} disabled={nextDisabled} onClick={() => step(1)}>
                &gt;
              </button>
            </div>
          </div>
        )}
      </div>
      {filters && (
        <div className="ads-portfolio-filters" role="group" aria-label={t.chooseCategory}>
          {FILTERS.map((f) => (
            <button key={f} type="button" data-work-filter={f} aria-pressed={f === filter} className="work-filter" onClick={() => choose(f)}>
              {t[FILTER_TEXT[f]]}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
