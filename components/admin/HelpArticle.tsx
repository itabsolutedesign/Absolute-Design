import Link from "next/link";
import { parseInline, type HelpBlock, type HelpTopic } from "@/lib/help";

// แสดงเนื้อหาคู่มือ (ใช้ข้อมูลจาก lib/help.ts)
function Rich({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((p, i) =>
        p.kind === "bold" ? (
          <strong key={i} className="font-semibold text-[#10292b]">
            {p.text}
          </strong>
        ) : p.kind === "code" ? (
          <code key={i} className="rounded-md bg-[#e0f2f2] px-1.5 py-0.5 text-[0.85em] text-[#064f4f] [overflow-wrap:anywhere]">
            {p.text}
          </code>
        ) : (
          <span key={i}>{p.text}</span>
        )
      )}
    </>
  );
}

function Block({ b }: { b: HelpBlock }) {
  if (b.type === "text") return <p className="leading-relaxed text-[#3d5456]"><Rich text={b.text} /></p>;
  if (b.type === "note")
    return (
      <div
        className={`rounded-2xl border px-4 py-3 text-sm leading-relaxed ${
          b.tone === "warn" ? "border-[#f2d18b] bg-[#fff8e6] text-[#5c4300]" : "border-[#bfe0e0] bg-[#eef8f8] text-[#064f4f]"
        }`}
      >
        <span className="mr-1.5 font-semibold">{b.tone === "warn" ? "ระวัง:" : "เคล็ดลับ:"}</span>
        <Rich text={b.text} />
      </div>
    );
  if (b.type === "image")
    return (
      <figure>
        <a href={b.src} target="_blank" rel="noreferrer" title="เปิดรูปขนาดเต็ม" className="block overflow-hidden rounded-2xl border border-[#d4e3e3] bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element -- แผนภาพ SVG ใน public/help (ไม่ต้องย่อรูป) */}
          <img src={b.src} alt={b.alt} loading="lazy" className="h-auto w-full" />
        </a>
        {b.caption && <figcaption className="mt-2 text-center text-sm text-[#53696b]">{b.caption}</figcaption>}
      </figure>
    );
  if (b.type === "steps" || b.type === "list")
    return (
      <div>
        {b.title && <h3 className="mb-3 font-semibold text-[#10292b]">{b.title}</h3>}
        {b.type === "steps" ? (
          <ol className="space-y-2.5">
            {b.items.map((it, i) => (
              <li key={i} className="flex gap-3 leading-relaxed text-[#3d5456]">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#008080] text-xs font-semibold text-white">
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <Rich text={it} />
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <ul className="space-y-2">
            {b.items.map((it, i) => (
              <li key={i} className="flex gap-3 leading-relaxed text-[#3d5456]">
                <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#008080]" aria-hidden="true" />
                <span className="min-w-0">
                  <Rich text={it} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  return (
    <div>
      {b.title && <h3 className="mb-3 font-semibold text-[#10292b]">{b.title}</h3>}
      <div className="overflow-x-auto rounded-2xl border border-[#d4e3e3]">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <thead>
            <tr className="border-b border-[#d4e3e3] bg-[#f6fbfb] text-[#53696b]">
              {b.head.map((h) => (
                <th key={h} scope="col" className="px-4 py-2.5 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e3eded]">
            {b.rows.map((r, i) => (
              <tr key={i}>
                {r.map((cell, j) => (
                  <td key={j} className={`px-4 py-2.5 align-top leading-relaxed ${j === 0 ? "font-medium text-[#10292b]" : "text-[#3d5456]"}`}>
                    <Rich text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function HelpArticle({ topic }: { topic: HelpTopic }) {
  return (
    <article className="rounded-3xl border border-[#d4e3e3] bg-white p-6 shadow-[0_1px_3px_rgba(16,41,43,0.06)] sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#008080]">{topic.group}</p>
      <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">{topic.title}</h1>
      <p className="mt-2 text-[#53696b]">{topic.summary}</p>
      {topic.adminPath && (
        <Link
          href={topic.adminPath}
          className="mt-4 inline-flex h-10 items-center rounded-xl bg-[#008080] px-4 text-sm font-semibold text-white shadow-[0_6px_16px_-8px_rgba(0,128,128,0.7)] hover:bg-[#006666] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#008080]/30"
        >
          ไปที่หน้านี้ →
        </Link>
      )}
      <div className="mt-8 space-y-7">
        {topic.blocks.map((b, i) => (
          <Block key={i} b={b} />
        ))}
      </div>
    </article>
  );
}
