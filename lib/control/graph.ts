import { prisma } from "@/lib/prisma";
import { getToken } from "@/lib/microsoft/graph";
import { getSharePoint, getStorageSettings } from "@/lib/microsoft/settings";
import { GraphError, UserFacingError, logInternal } from "@/lib/control/errors";
import { BAD_NAME_CHARS } from "@/lib/control/file-types";

// แทน lib/graph.ts ของต้นทาง (MSAL + .env) — ฟังก์ชันชื่อเดิม แต่ใช้การเชื่อมต่อ SharePoint ที่เก็บในฐานข้อมูล
// (หลังบ้าน › ตั้งค่าระบบ › ตั้งค่า Key ต่างๆ / ตั้งค่าการจัดเก็บข้อมูล)
// ยังไม่เชื่อมต่อ SharePoint → ไฟล์ (เช่น โลโก้ลูกค้า) เก็บในตาราง media แทน id ขึ้นต้น "media_"
//   (isPublic = false → /media/[id] ไม่เสิร์ฟ ดาวน์โหลดได้ผ่าน route ที่ตรวจสิทธิ์เท่านั้น)
// เชื่อมต่อ SharePoint แล้ว → ต้องตั้ง Root path เสมอ ทุกการอ่าน/เขียนถูกจำกัดให้อยู่ใต้ Root path

const GRAPH = "https://graph.microsoft.com/v1.0";
const MEDIA = "media_";

export type DriveItem = {
  id: string;
  name: string;
  size?: number;
  webUrl?: string;
  lastModifiedDateTime?: string;
  file?: { mimeType?: string };
  folder?: { childCount: number };
};

/** ตัด / หน้า-หลัง และกัน path traversal (..) */
function cleanPath(p = ""): string {
  const parts = p.replace(/\\/g, "/").split("/").map((x) => x.trim()).filter(Boolean);
  if (parts.some((x) => x === "." || x === "..")) throw new UserFacingError("ที่อยู่โฟลเดอร์ไม่ถูกต้อง", 400);
  return parts.join("/");
}
/** path ที่ผู้ใช้ส่งมา (เช่น ?folder=) — ห้าม .. และอักขระ : * ? " < > | # % */
export function userFolder(p = ""): string {
  const clean = cleanPath(p);
  if (clean.length > 400 || BAD_NAME_CHARS.test(clean)) throw new UserFacingError('ชื่อโฟลเดอร์ไม่ถูกต้อง (ห้ามใช้ : * ? " < > | # % และ ..)', 400);
  return clean;
}
const encodePath = (p: string) => p.split("/").map(encodeURIComponent).join("/");

const ROOT_MISSING =
  "ยังไม่ได้ตั้ง Root path ของระบบ — ตั้งค่าที่หลังบ้าน › ตั้งค่าระบบ › ตั้งค่าการจัดเก็บข้อมูล (ระบบไม่เปิดให้เข้าถึงทั้งคลังเอกสาร)";

async function sp() {
  return getSharePoint(); // null = ยังไม่เปิดใช้งาน / ตั้งค่าไม่ครบ
}
async function requireSp() {
  const s = await sp();
  if (!s) throw new UserFacingError("ยังไม่ได้เชื่อมต่อ SharePoint / OneDrive — ตั้งค่าที่หลังบ้าน › ตั้งค่าระบบ › ตั้งค่า Key ต่างๆ", 409);
  return s;
}
/** Root path ต้องตั้งไว้เสมอเมื่อใช้ SharePoint (fail closed — ไม่ตั้ง = ปฏิเสธ ไม่ใช่เปิดทั้งคลังเอกสาร) */
async function requireRoot() {
  const root = await rootFolder();
  if (!root) throw new UserFacingError(ROOT_MISSING, 409);
  return root;
}

export async function graphFetch(path: string, init: RequestInit = {}) {
  const s = await requireSp();
  const token = await getToken(s.credentials);
  const res = await fetch(path.startsWith("http") ? path : `${GRAPH}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    // เนื้อหา error ของ Graph (request id, drive/item id) เก็บใน log ฝั่งเซิร์ฟเวอร์เท่านั้น
    const ref = logInternal("graph", `${init.method ?? "GET"} ${res.status}: ${(await res.text().catch(() => "")).slice(0, 2000)}`);
    throw new GraphError(res.status, ref);
  }
  return res;
}

/** siteId และ driveId (document library) ที่เลือกไว้ในหลังบ้าน */
export async function getSiteAndDrive() {
  const s = await sp();
  if (!s) return { siteId: "media", driveId: "media" };
  return { siteId: s.siteId, driveId: s.driveId };
}

/** Root path ที่แอปเข้าถึงได้ (หลังบ้าน › ตั้งค่าระบบ › ตั้งค่าการจัดเก็บข้อมูล · "" = รากของคลังเอกสาร) */
export async function rootFolder() {
  return cleanPath((await getStorageSettings()).root);
}
/** path ย่อยของเอกสารแต่ละประเภท (สัมพัทธ์กับ Root path) */
export async function storagePath(kind: "uploads" | "customers" | "quotations" | "services") {
  return cleanPath((await getStorageSettings()).paths[kind]);
}
/** โฟลเดอร์โลโก้ลูกค้า (path เต็มในคลังเอกสาร = Root path / path ย่อย) */
export async function customerFolder() {
  return resolveFolder(await storagePath("customers"));
}

export async function resolveFolder(sub = "") {
  return [await rootFolder(), cleanPath(sub)].filter(Boolean).join("/");
}

function folderUrl(driveId: string, fullPath: string, suffix: string) {
  return fullPath ? `/drives/${driveId}/root:/${encodePath(fullPath)}:${suffix}` : `/drives/${driveId}/root${suffix}`;
}

// ---------- เก็บในฐานข้อมูล (ยังไม่เชื่อมต่อ SharePoint) ----------
async function mediaUpload(target: string, body: ArrayBuffer, contentType: string): Promise<DriveItem> {
  const m = await prisma.media.create({
    // isPublic: false = ไฟล์ภายใน ห้ามเสิร์ฟผ่าน /media/[id] (สาธารณะ)
    data: { name: target.slice(0, 300), mime: contentType, size: body.byteLength, data: Buffer.from(body), isPublic: false },
  });
  return { id: MEDIA + m.id, name: target.split("/").pop() ?? target, size: body.byteLength, file: { mimeType: contentType } };
}
async function mediaDownload(itemId: string) {
  const m = await prisma.media.findFirst({ where: { id: itemId.slice(MEDIA.length), isPublic: false } });
  if (!m) throw new UserFacingError("ไม่พบไฟล์", 404);
  return new Response(new Uint8Array(m.data), { headers: { "Content-Type": m.mime, "Content-Length": String(m.size) } });
}

// ---------- ฟังก์ชันเดิมของต้นทาง ----------

/** รายการไฟล์ในโฟลเดอร์ (path สัมพัทธ์กับ Root path) — ต้องเชื่อมต่อ SharePoint และตั้ง Root path */
export async function listFiles(folderPath = ""): Promise<DriveItem[]> {
  const { driveId } = await requireSp();
  const root = await requireRoot();
  const full = [root, userFolder(folderPath)].filter(Boolean).join("/");
  const data = await (await graphFetch(folderUrl(driveId, full, "/children"))).json();
  return data.value as DriveItem[];
}

/** ตรวจว่าไฟล์อยู่ภายใต้ Root path จริง (กันดาวน์โหลดไฟล์นอกโฟลเดอร์ที่อนุญาต) — ไม่ตั้ง Root path = ปฏิเสธ */
async function assertInRoot(driveId: string, itemId: string) {
  const root = await requireRoot();
  const item = await (await graphFetch(`/drives/${driveId}/items/${encodeURIComponent(itemId)}?$select=id,parentReference`)).json();
  const raw: string = item.parentReference?.path ?? "";
  const parent = decodeURIComponent(raw.split("root:")[1] ?? "").replace(/^\/+/, "");
  if (parent !== root && !parent.startsWith(root + "/")) throw new UserFacingError("ไม่มีสิทธิ์เข้าถึงไฟล์นี้ (อยู่นอกโฟลเดอร์ของระบบ)", 403);
}

/** ดาวน์โหลดไฟล์ (คืนค่าเป็น Response) — ผู้เรียกต้องตรวจก่อนว่า id อยู่ในตาราง cc_files */
export async function downloadFile(itemId: string) {
  if (itemId.startsWith(MEDIA)) return mediaDownload(itemId);
  const { driveId } = await requireSp();
  await assertInRoot(driveId, itemId);
  return graphFetch(`/drives/${driveId}/items/${encodeURIComponent(itemId)}/content`);
}

type UploadOpts = {
  /** rename = ชื่อซ้ำให้ SharePoint ตั้งชื่อใหม่ (ไม่เขียนทับ — ค่าเริ่มต้น) · replace = ทับไฟล์เดิม (เฉพาะไฟล์ที่ระบบสร้างเอง เช่น PDF เอกสาร) */
  conflict?: "rename" | "replace";
  contentType?: string;
};

/** อัปโหลดไฟล์เล็ก (< 4MB) — folderPath สัมพัทธ์กับ Root path ไม่ระบุ = path "ไฟล์แนบทั่วไป" */
export async function uploadSmallFile(fileName: string, body: ArrayBuffer, folderPath?: string, opts: UploadOpts = {}) {
  const name = cleanPath(fileName);
  if (!name || name.includes("/") || BAD_NAME_CHARS.test(name)) throw new UserFacingError("ชื่อไฟล์ไม่ถูกต้อง", 400);
  const contentType = opts.contentType ?? "application/octet-stream";
  const s = await sp();
  if (s) await requireRoot();
  const target = [await resolveFolder(folderPath || (await storagePath("uploads"))), name].filter(Boolean).join("/");
  if (!s) return mediaUpload(target, body, contentType);
  const conflict = opts.conflict ?? "rename";
  const res = await graphFetch(`/drives/${s.driveId}/root:/${encodePath(target)}:/content?@microsoft.graph.conflictBehavior=${conflict}`, {
    method: "PUT",
    body,
    headers: { "Content-Type": contentType },
  });
  return (await res.json()) as DriveItem;
}

/** อัปโหลดไฟล์ไปยัง path เต็มในคลังเอกสาร (ทับไฟล์เดิมถ้าชื่อซ้ำ — ใช้กับไฟล์ที่ระบบตั้งชื่อเอง เช่น โลโก้ลูกค้า) ต้องอยู่ใต้ Root path */
export async function uploadToPath(fullPath: string, body: ArrayBuffer, contentType = "application/octet-stream") {
  const target = cleanPath(fullPath);
  if (!target) throw new UserFacingError("ที่อยู่ไฟล์ไม่ถูกต้อง", 400);
  const s = await sp();
  if (!s) return mediaUpload(target, body, contentType);
  const root = await requireRoot();
  if (!target.startsWith(root + "/")) throw new UserFacingError("ไม่อนุญาตให้บันทึกไฟล์นอก Root path ของระบบ", 403);
  const res = await graphFetch(`/drives/${s.driveId}/root:/${encodePath(target)}:/content?@microsoft.graph.conflictBehavior=replace`, {
    method: "PUT",
    body,
    headers: { "Content-Type": contentType },
  });
  return (await res.json()) as DriveItem;
}

/** ดาวน์โหลดไฟล์ตาม id โดยไม่ตรวจโฟลเดอร์หลัก — ใช้กับไฟล์ที่ระบบอ้างถึงเองเท่านั้น (id มาจากฐานข้อมูล เช่น โลโก้ลูกค้า) */
export async function downloadById(itemId: string) {
  if (itemId.startsWith(MEDIA)) return mediaDownload(itemId);
  const { driveId } = await requireSp();
  return graphFetch(`/drives/${driveId}/items/${encodeURIComponent(itemId)}/content`);
}

/** ลบไฟล์ตาม id (id มาจากฐานข้อมูลเท่านั้น) */
export async function deleteById(itemId: string) {
  if (itemId.startsWith(MEDIA)) {
    await prisma.media.deleteMany({ where: { id: itemId.slice(MEDIA.length), isPublic: false } });
    return;
  }
  const { driveId } = await requireSp();
  await graphFetch(`/drives/${driveId}/items/${encodeURIComponent(itemId)}`, { method: "DELETE" });
}

// ---------- File Manager (หลังบ้าน › จัดการไฟล์) ----------
// ทุกคำสั่งทำงานเฉพาะใต้ Root path · id ของไฟล์/โฟลเดอร์ต้องอยู่ใต้ Root path เสมอ (ตรวจกับ Graph ทุกครั้ง)
// โฟลเดอร์ที่ระบบใช้เก็บเอกสาร (ตั้งค่าการจัดเก็บข้อมูล) เปลี่ยนชื่อ/ลบไม่ได้

export type ManagedItem = {
  id: string;
  name: string;
  isFolder: boolean;
  size: number | null;
  childCount: number | null;
  mimeType: string | null;
  modifiedAt: string | null;
  webUrl: string | null;
  system: boolean; // โฟลเดอร์ที่ระบบใช้ (ห้ามเปลี่ยนชื่อ/ลบ)
};

/** ชื่อไฟล์/โฟลเดอร์ใหม่จากผู้ใช้ — ห้าม / \ : * ? " < > | # % และ . นำหน้า/ท้าย */
export function itemName(raw: string): string {
  const name = String(raw ?? "").normalize("NFC").trim().replace(/\s+/g, " ");
  if (!name || name.length > 200 || name.includes("/") || BAD_NAME_CHARS.test(name) || /^\.+$/.test(name) || name.endsWith("."))
    throw new UserFacingError('ชื่อไม่ถูกต้อง (ห้ามใช้ / \\ : * ? " < > | # % ห้ามลงท้ายด้วยจุด และยาวไม่เกิน 200 ตัวอักษร)', 400);
  return name;
}

/** path เต็มของโฟลเดอร์ที่ระบบใช้เก็บเอกสาร (Root path เองก็นับเป็นของระบบ) */
async function systemFolders(): Promise<Set<string>> {
  const root = await requireRoot();
  const kinds = ["uploads", "customers", "quotations", "services"] as const;
  const subs = await Promise.all(kinds.map((k) => storagePath(k)));
  const out = new Set<string>([root]);
  for (const s of subs) {
    if (!s) continue;
    // นับทุกระดับของ path ย่อย (เช่น เอกสาร/ใบเสนอราคา → เอกสาร และ เอกสาร/ใบเสนอราคา)
    const parts = s.split("/");
    for (let i = 1; i <= parts.length; i++) out.add([root, ...parts.slice(0, i)].join("/"));
  }
  return out;
}

type RawItem = DriveItem & { parentReference?: { path?: string } };
const parentPathOf = (it: RawItem) => decodeURIComponent((it.parentReference?.path ?? "").split("root:")[1] ?? "").replace(/^\/+/, "");

/** อ่านข้อมูลไฟล์/โฟลเดอร์ตาม id และยืนยันว่าอยู่ใต้ Root path (คืน path เต็มด้วย) */
export async function getManagedItem(itemId: string) {
  if (!itemId || itemId.length > 200 || itemId.startsWith(MEDIA)) throw new UserFacingError("ไม่พบไฟล์", 404);
  const { driveId } = await requireSp();
  const root = await requireRoot();
  const it = (await (
    await graphFetch(`/drives/${driveId}/items/${encodeURIComponent(itemId)}?$select=id,name,size,file,folder,parentReference,webUrl,lastModifiedDateTime`)
  ).json()) as RawItem;
  const parent = parentPathOf(it);
  if (parent !== root && !parent.startsWith(root + "/")) throw new UserFacingError("ไม่มีสิทธิ์เข้าถึงรายการนี้ (อยู่นอกโฟลเดอร์ของระบบ)", 403);
  return { driveId, item: it, fullPath: [parent, it.name].join("/") };
}

/** สร้างโฟลเดอร์ตาม path เต็ม (สร้างทีละระดับ · มีอยู่แล้วข้ามไป) — ใช้ตอน Root path ยังไม่มีใน SharePoint */
async function ensureFolderChain(driveId: string, full: string) {
  const parts = full.split("/").filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    try {
      await graphFetch(folderUrl(driveId, parts.slice(0, i).join("/"), "/children"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: parts[i], folder: {}, "@microsoft.graph.conflictBehavior": "fail" }),
      });
    } catch (e) {
      if (!(e instanceof GraphError && e.status === 409)) throw e; // 409 = มีอยู่แล้ว
    }
  }
}

/**
 * รายการทั้งไฟล์และโฟลเดอร์ เรียงโฟลเดอร์ก่อน — เรียก Graph ครั้งเดียว (โฟลเดอร์ + $expand=children)
 * - folderId (จากการกดเข้าโฟลเดอร์) ใช้ก่อนเสมอ — ไม่ต้องประกอบ path จากชื่อ (ชื่อที่มี # % ' ( ) ฯลฯ ก็เปิดได้)
 * - ไม่มี folderId → ใช้ path สัมพัทธ์กับ Root path (เช่นจากแถบตำแหน่ง)
 * - Root path ยังไม่มีใน SharePoint → สร้างให้ · โฟลเดอร์ย่อยไม่พบ → 404 พร้อมข้อความ
 */
export async function listManaged(
  folderPath = "",
  folderId = "",
): Promise<{ root: string; folder: string; folderId: string; items: ManagedItem[] }> {
  const [{ driveId }, root, sys] = await Promise.all([requireSp(), requireRoot(), systemFolders()]);
  const sel = "$select=id,name,folder,parentReference&$expand=children($select=id,name,size,file,folder,webUrl,lastModifiedDateTime)";
  type Folder = RawItem & { children?: DriveItem[] };
  const NOT_FOUND = "ไม่พบโฟลเดอร์นี้ — อาจถูกลบ ย้าย หรือเปลี่ยนชื่อ";

  let it: Folder;
  let full: string;
  if (folderId) {
    if (folderId.length > 200 || folderId.startsWith(MEDIA)) throw new UserFacingError(NOT_FOUND, 404);
    try {
      it = (await (await graphFetch(`/drives/${driveId}/items/${encodeURIComponent(folderId)}?${sel}`)).json()) as Folder;
    } catch (e) {
      if (e instanceof GraphError && e.status === 404) throw new UserFacingError(NOT_FOUND, 404);
      throw e;
    }
    const parent = parentPathOf(it);
    full = parent ? `${parent}/${it.name}` : it.name;
    if (full !== root && !full.startsWith(root + "/")) throw new UserFacingError("ไม่มีสิทธิ์เข้าถึงรายการนี้ (อยู่นอกโฟลเดอร์ของระบบ)", 403);
  } else {
    const rel = userFolder(folderPath);
    full = [root, rel].filter(Boolean).join("/");
    const lookup = async () => (await (await graphFetch(folderUrl(driveId, full, `?${sel}`))).json()) as Folder;
    try {
      it = await lookup();
    } catch (e) {
      if (!(e instanceof GraphError && e.status === 404)) throw e;
      if (rel) throw new UserFacingError(`ไม่พบโฟลเดอร์ "${rel}" — อาจถูกลบ ย้าย หรือเปลี่ยนชื่อ`, 404);
      await ensureFolderChain(driveId, root); // Root path ยังไม่ถูกสร้าง
      it = await lookup();
    }
  }
  if (!it.folder) throw new UserFacingError("รายการนี้ไม่ใช่โฟลเดอร์", 400);

  const items: ManagedItem[] = (it.children ?? []).map((x) => ({
    id: x.id,
    name: x.name,
    isFolder: Boolean(x.folder),
    size: x.folder ? null : (x.size ?? null),
    childCount: x.folder ? x.folder.childCount : null,
    mimeType: x.file?.mimeType ?? null,
    modifiedAt: x.lastModifiedDateTime ?? null,
    webUrl: x.webUrl ?? null,
    system: Boolean(x.folder) && sys.has(`${full}/${x.name}`),
  }));
  items.sort((a, b) => Number(b.isFolder) - Number(a.isFolder) || a.name.localeCompare(b.name, "th"));
  return { root, folder: full === root ? "" : full.slice(root.length + 1), folderId: it.id, items };
}

/** ปลายทางของอัปโหลด/สร้างโฟลเดอร์: id (ตรวจว่าอยู่ใต้ Root path) หรือ path สัมพัทธ์ */
async function targetFolder(folderPath: string, folderId?: string): Promise<{ id: string } | { full: string }> {
  if (folderId) {
    const { item } = await getManagedItem(folderId);
    if (!item.folder) throw new UserFacingError("ปลายทางไม่ใช่โฟลเดอร์", 400);
    return { id: item.id };
  }
  return { full: [await requireRoot(), userFolder(folderPath)].filter(Boolean).join("/") };
}

/** สร้างโฟลเดอร์ใหม่ (ชื่อซ้ำ = error) */
export async function createManagedFolder(parentPath: string, rawName: string, parentId?: string) {
  const { driveId } = await requireSp();
  const name = itemName(rawName);
  const at = await targetFolder(parentPath, parentId);
  const url = "id" in at ? `/drives/${driveId}/items/${encodeURIComponent(at.id)}/children` : folderUrl(driveId, at.full, "/children");
  try {
    const res = await graphFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, folder: {}, "@microsoft.graph.conflictBehavior": "fail" }),
    });
    return (await res.json()) as DriveItem;
  } catch (e) {
    if (e instanceof GraphError && e.status === 409) throw new UserFacingError(`มีไฟล์หรือโฟลเดอร์ชื่อ "${name}" อยู่แล้ว`, 409);
    throw e;
  }
}

/** อัปโหลดไฟล์เล็ก (< 4MB) เข้าโฟลเดอร์ใต้ Root path — ชื่อซ้ำให้ SharePoint ตั้งชื่อใหม่ (ไม่เขียนทับ) */
export async function uploadManaged(folderPath: string, name: string, body: ArrayBuffer, contentType: string, folderId?: string) {
  const { driveId } = await requireSp();
  const at = await targetFolder(folderPath, folderId);
  const file = itemName(name);
  const url =
    "id" in at
      ? `/drives/${driveId}/items/${encodeURIComponent(at.id)}:/${encodeURIComponent(file)}:/content`
      : `/drives/${driveId}/root:/${encodePath(`${at.full}/${file}`)}:/content`;
  const res = await graphFetch(`${url}?@microsoft.graph.conflictBehavior=rename`, {
    method: "PUT",
    body,
    headers: { "Content-Type": contentType },
  });
  return (await res.json()) as DriveItem;
}

async function assertNotSystem(fullPath: string, isFolder: boolean) {
  if (isFolder && (await systemFolders()).has(fullPath))
    throw new UserFacingError("โฟลเดอร์นี้ระบบใช้เก็บเอกสาร — เปลี่ยนชื่อหรือลบไม่ได้ (แก้ได้ที่ ตั้งค่าระบบ › ตั้งค่าการจัดเก็บข้อมูล)", 409);
}

/** เปลี่ยนชื่อไฟล์/โฟลเดอร์ (ชื่อซ้ำ = error) */
export async function renameManaged(itemId: string, rawName: string) {
  const name = itemName(rawName);
  const { driveId, item, fullPath } = await getManagedItem(itemId);
  await assertNotSystem(fullPath, Boolean(item.folder));
  try {
    const res = await graphFetch(`/drives/${driveId}/items/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    return (await res.json()) as DriveItem;
  } catch (e) {
    if (e instanceof GraphError && e.status === 409) throw new UserFacingError(`มีไฟล์หรือโฟลเดอร์ชื่อ "${name}" อยู่แล้ว`, 409);
    throw e;
  }
}

/** ลบไฟล์/โฟลเดอร์ (ไปอยู่ในถังรีไซเคิลของ SharePoint กู้คืนได้ภายใน 93 วัน) */
export async function deleteManaged(itemId: string) {
  const { driveId, item, fullPath } = await getManagedItem(itemId);
  await assertNotSystem(fullPath, Boolean(item.folder));
  await graphFetch(`/drives/${driveId}/items/${encodeURIComponent(itemId)}`, { method: "DELETE" });
  return item;
}

/** ดาวน์โหลดไฟล์ตาม id (ต้องอยู่ใต้ Root path · โฟลเดอร์ดาวน์โหลดไม่ได้) */
export async function downloadManaged(itemId: string) {
  const { driveId, item } = await getManagedItem(itemId);
  if (item.folder) throw new UserFacingError("ดาวน์โหลดได้เฉพาะไฟล์", 400);
  const res = await graphFetch(`/drives/${driveId}/items/${encodeURIComponent(itemId)}/content`);
  return { res, name: item.name };
}
