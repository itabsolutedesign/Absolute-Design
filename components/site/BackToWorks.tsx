"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FILTER_CATEGORIES } from "@/lib/works";

// ลิงก์กลับไปหน้าผลงาน โดยคงหมวดที่เลือกไว้ (?category=)
export default function BackToWorks({ base, className, children }: { base: string; className: string; children: React.ReactNode }) {
  const [hrefWithState, setHref] = useState(base);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const cat = q.get("category");
    if (cat && (FILTER_CATEGORIES as readonly string[]).includes(cat))
      // eslint-disable-next-line react-hooks/set-state-in-effect -- อ่านจาก URL ได้เฉพาะฝั่งเบราว์เซอร์
      setHref(`${base}?category=${cat}`);
  }, [base]);
  return (
    <Link className={className} href={hrefWithState} data-astro-cid-53auzzrf="">
      {children}
    </Link>
  );
}
