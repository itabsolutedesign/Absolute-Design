// สร้างหน้าคู่มือการใช้งานแบบแยก (HTML ไฟล์เดียว) จากเนื้อหาเดียวกับในหลังบ้าน (lib/help.ts)
// รัน: npx tsx scripts/build-help.ts  → docs/user-guide.html
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HELP_GROUPS, HELP_TOPICS, parseInline, type HelpBlock } from "../lib/help";

const root = join(__dirname, "..");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rich = (s: string) =>
  parseInline(s)
    .map((p) => (p.kind === "bold" ? `<strong>${esc(p.text)}</strong>` : p.kind === "code" ? `<code>${esc(p.text)}</code>` : esc(p.text)))
    .join("");

/** รูปใน public/ → ฝังเป็น data URI (ไฟล์คู่มือ HTML ไฟล์เดียว เปิดได้โดยไม่ต้องมีเว็บ) */
const dataUri = (src: string) => {
  const file = readFileSync(join(root, "public", src.replace(/^\/+/, "")));
  const mime = src.endsWith(".svg") ? "image/svg+xml" : src.endsWith(".png") ? "image/png" : "image/jpeg";
  return `data:${mime};base64,${file.toString("base64")}`;
};

function block(b: HelpBlock): string {
  if (b.type === "text") return `<p>${rich(b.text)}</p>`;
  if (b.type === "image")
    return `<figure style="margin:0"><img src="${dataUri(b.src)}" alt="${esc(b.alt)}" style="width:100%;height:auto;border:1px solid #d4e3e3;border-radius:16px">${b.caption ? `<figcaption style="text-align:center;font-size:14px;color:#53696b;margin-top:8px">${esc(b.caption)}</figcaption>` : ""}</figure>`;
  if (b.type === "note")
    return `<div class="note ${b.tone === "warn" ? "warn" : ""}"><b>${b.tone === "warn" ? "ระวัง" : "เคล็ดลับ"}</b> ${rich(b.text)}</div>`;
  const title = "title" in b && b.title ? `<h3>${esc(b.title)}</h3>` : "";
  if (b.type === "steps") return `${title}<ol class="steps">${b.items.map((i) => `<li>${rich(i)}</li>`).join("")}</ol>`;
  if (b.type === "list") return `${title}<ul class="dots">${b.items.map((i) => `<li>${rich(i)}</li>`).join("")}</ul>`;
  return `${title}<div class="scroll"><table class="stack"><thead><tr>${b.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${b.rows
    .map((r) => `<tr>${r.map((c) => `<td>${rich(c)}</td>`).join("")}</tr>`)
    .join("")}</tbody></table></div>`;
}

const logo = `data:image/png;base64,${readFileSync(join(root, "public/site/logo-mark.png")).toString("base64")}`;
const updated = new Intl.DateTimeFormat("th-TH", { dateStyle: "long", timeZone: "Asia/Bangkok" }).format(new Date());

const toc = HELP_GROUPS.map(
  (g) =>
    `<div class="tg"><p>${esc(g)}</p>${HELP_TOPICS.filter((t) => t.group === g)
      .map((t) => `<a href="#${t.slug}">${esc(t.title)}</a>`)
      .join("")}</div>`
).join("");

const cards = HELP_TOPICS.map(
  (t) => `<a class="card" href="#${t.slug}"><span class="cg">${esc(t.group)}</span><b>${esc(t.title)}</b><span>${esc(t.summary)}</span></a>`
).join("");

const sections = HELP_TOPICS.map(
  (t) => `<section class="topic" id="${t.slug}">
  <p class="eyebrow">${esc(t.group)}${t.adminPath ? ` · <code>${esc(t.adminPath)}</code>` : ""}</p>
  <h2>${esc(t.title)}</h2>
  <p class="sum">${esc(t.summary)}</p>
  ${t.blocks.map(block).join("\n  ")}
  <a class="top" href="#top">↑ กลับด้านบน</a>
</section>`
).join("\n");

const html = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>คู่มือการใช้งานหลังบ้าน</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Prompt:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
/* VOICE: คู่มือพนักงาน อ่านง่าย เป็นกันเอง ทีละขั้น
   IDEA: สมุดคู่มือประจำโรงซ่อมเครื่องจักร มีแถบดัชนีด้านข้างเหมือนแฟ้มคู่มือช่าง
   PICTURE: แถบหัวสี teal ของบริษัทพร้อมโลโก้ และการ์ดหัวข้อทั้งหมดในหน้าจอแรก
   COLOUR and TYPE: teal #008080 นำ, เขียวเข้ม #064f4f รอง, เหลือง #ffd866 จุดเน้น · Prompt
   LAYOUT: สารบัญติดด้านซ้าย (จอใหญ่) เนื้อหาคอลัมน์เดียว 70 ตัวอักษร ตารางเรียงซ้อนบนมือถือ */
:root{color-scheme:light dark;--bg:light-dark(#eef5f5,#0b1f1f);--card:light-dark(#fff,#112b2b);--ink:light-dark(#10292b,#e3f1f1);--mut:light-dark(#53696b,#9dbcbc);--line:light-dark(#d4e3e3,#24474a);--brand:light-dark(#008080,#3fb9b9);--soft:light-dark(#e0f2f2,#16393a);--deep:#064f4f;--acc:#ffd866}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 Prompt,"Noto Sans Thai",system-ui,sans-serif;overflow-x:clip}
html{scroll-padding-top:24px;scroll-behavior:smooth}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}.card{transition:none}}
a{color:var(--brand)}
code{font:0.88em/1.4 ui-monospace,Menlo,monospace;background:var(--soft);color:var(--brand);padding:1px 6px;border-radius:6px;overflow-wrap:anywhere}
header{background:linear-gradient(135deg,#008080,#066a6a 55%,#043d3d);color:#fff;padding:clamp(28px,5vw,56px) max(5vw,16px) clamp(32px,5vw,64px)}
.brand{display:flex;align-items:center;gap:12px;margin-bottom:clamp(24px,4vw,44px)}
.brand img{width:48px;height:48px;background:#fff;border-radius:14px;padding:4px}
.brand b{display:block;font-weight:600}.brand span{font-size:13px;color:#b8e3e3}
header h1{font-size:clamp(32px,5vw,52px);line-height:1.1;margin:0 0 12px;text-wrap:balance;font-weight:700}
header h1::before{content:"";display:block;width:56px;height:4px;border-radius:4px;background:var(--acc);margin-bottom:18px}
header p{max-width:62ch;margin:0;color:#d4eeee;font-size:17px}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:12px;margin-top:clamp(24px,4vw,36px);max-width:1240px}
.card{display:flex;flex-direction:column;gap:4px;padding:16px 18px;border-radius:16px;background:rgb(255 255 255/.1);border:1px solid rgb(255 255 255/.18);color:#fff;text-decoration:none;transition:background .2s,transform .2s;min-height:44px}
.card:hover{background:rgb(255 255 255/.18);transform:translateY(-2px)}
.card b{font-weight:600}.card span{font-size:13px;color:#cdeaea;line-height:1.5}.card .cg{color:var(--acc);font-size:12px}
.wrap{display:grid;grid-template-columns:minmax(0,1fr);gap:32px;max-width:1240px;margin:0 auto;padding:clamp(24px,4vw,48px) max(5vw,16px)}
@media(min-width:960px){.wrap{grid-template-columns:230px minmax(0,1fr)}nav.toc{position:sticky;top:24px;align-self:start;max-height:calc(100vh - 48px);overflow:auto}}
nav.toc .tg{margin-bottom:16px}
nav.toc p{margin:0 0 6px 12px;font-size:12px;color:var(--mut);font-weight:600}
nav.toc a{display:block;padding:8px 12px;border-radius:12px;text-decoration:none;color:var(--ink);font-size:14px;min-height:36px}
nav.toc a:hover,nav.toc a.on{background:var(--brand);color:#fff}
@media(max-width:959px){nav.toc{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px}nav.toc .tg{display:contents}nav.toc p{display:none}nav.toc a{flex:none;background:var(--card);border:1px solid var(--line);min-height:44px;display:flex;align-items:center}}
.topic{background:var(--card);border:1px solid var(--line);border-radius:24px;padding:clamp(20px,3.5vw,36px);margin-bottom:20px}
.eyebrow{margin:0;color:var(--brand);font-size:13px;font-weight:600}
.topic h2{font-size:clamp(24px,3vw,32px);line-height:1.15;margin:4px 0 6px}
.sum{color:var(--mut);margin:0 0 22px;max-width:70ch}
.topic h3{font-size:17px;margin:26px 0 10px}
.topic p,.topic li{max-width:72ch}
ol.steps{list-style:none;padding:0;margin:0;counter-reset:s}
ol.steps li{counter-increment:s;position:relative;padding:6px 0 6px 42px}
ol.steps li::before{content:counter(s);position:absolute;left:0;top:6px;width:28px;height:28px;border-radius:50%;background:var(--brand);color:#fff;font-size:13px;font-weight:600;display:grid;place-items:center}
ul.dots{list-style:none;padding:0;margin:0}
ul.dots li{position:relative;padding:5px 0 5px 22px}
ul.dots li::before{content:"";position:absolute;left:4px;top:16px;width:7px;height:7px;border-radius:50%;background:var(--brand)}
.note{margin:18px 0;padding:12px 16px;border-radius:16px;background:var(--soft);border:1px solid var(--line);font-size:15px}
.note b{color:var(--brand);margin-right:4px}
.note.warn{background:light-dark(#fff8e6,#2e2610);border-color:light-dark(#f2d18b,#6b5a26)}.note.warn b{color:light-dark(#8a6200,#ffd866)}
.scroll{overflow-x:auto;border:1px solid var(--line);border-radius:16px}
table{width:100%;border-collapse:collapse;font-size:15px}
th{background:var(--soft);text-align:left;font-weight:600;color:var(--mut);padding:10px 14px}
td{padding:10px 14px;border-top:1px solid var(--line);vertical-align:top}
td:first-child{font-weight:500}
.top{display:inline-block;margin-top:18px;font-size:14px;text-decoration:none}
footer{text-align:center;color:var(--mut);font-size:13px;padding:0 16px 40px}
@media(max-width:600px){table{font-size:14px}.stack thead{display:none}.stack tr{display:grid;padding:10px 14px;border-top:1px solid var(--line)}.stack tr:first-child{border-top:0}.stack td{display:flow-root;border:0;padding:3px 0;padding-inline-start:7.5em}.stack td::before{content:attr(data-l);float:inline-start;width:7em;margin-inline-start:-7.5em;color:var(--mut);font-weight:500;font-size:13px}.stack td:empty{display:none}}
</style>
<script>new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true})</script>
</head>
<body>
<header id="top">
  <div class="brand"><img src="${logo}" alt=""><div><b>Absolute Design and Service</b><span>ระบบจัดการหลังบ้าน</span></div></div>
  <h1>คู่มือการใช้งานหลังบ้าน</h1>
  <p>วิธีใช้ระบบทีละหน้า ตั้งแต่ตอบข้อความลูกค้า จัดการคำสั่งซื้อ เพิ่มสินค้าและผลงาน ไปจนถึงแก้ข้อความบนเว็บไซต์ ภาษาไทยและอังกฤษ</p>
  <div class="cards">${cards}</div>
</header>
<div class="wrap">
  <nav class="toc" aria-label="สารบัญ">${toc}</nav>
  <main>
${sections}
  </main>
</div>
<footer>อัปเดตล่าสุด ${esc(updated)} · หลังบ้านอยู่ที่ <code>/ab-admin</code> · คู่มือเดียวกันนี้เปิดได้ในหลังบ้านที่เมนู "คู่มือการใช้งาน"</footer>
<script>
{
  const links = [...document.querySelectorAll("nav.toc a")];
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) for (const a of links) a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id);
  }, { rootMargin: "-20% 0px -70% 0px" });
  document.querySelectorAll("section.topic").forEach((s) => io.observe(s));
}
</script>
</body>
</html>
`;

const out = join(root, "docs/user-guide.html");
writeFileSync(out, html);
console.log(`เขียน ${out} (${(html.length / 1024).toFixed(0)} KB, ${HELP_TOPICS.length} หัวข้อ)`);
