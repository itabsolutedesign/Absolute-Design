// จำนวนเงินเป็นตัวอักษรภาษาไทย เช่น 417 → "สี่ร้อยสิบเจ็ดบาทถ้วน" (ใช้ในหนังสือรับรอง 50 ทวิ)

const DIGIT = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const PLACE = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

/** ตัวเลขไม่เกิน 6 หลัก (หนึ่งกลุ่มก่อน "ล้าน") */
function group(n: string): string {
  const s = n.replace(/^0+/, "");
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const d = Number(s[i]);
    const pos = s.length - i - 1;
    if (!d) continue;
    if (pos === 1 && d === 1) out += "สิบ";
    else if (pos === 1 && d === 2) out += "ยี่สิบ";
    else if (pos === 0 && d === 1 && s.length > 1) out += "เอ็ด";
    else out += DIGIT[d] + PLACE[pos];
  }
  return out;
}

function words(intStr: string): string {
  const parts: string[] = [];
  let rest = intStr;
  while (rest.length > 6) {
    parts.unshift(rest.slice(-6));
    rest = rest.slice(0, -6);
  }
  parts.unshift(rest);
  return parts.map((p, i) => group(p) + (i < parts.length - 1 ? "ล้าน" : "")).join("");
}

export function bahtText(amount: number): string {
  if (!Number.isFinite(amount)) return "";
  const neg = amount < 0;
  const [b, st] = Math.abs(amount).toFixed(2).split(".");
  const baht = words(b);
  const satang = Number(st) ? `${group(st)}สตางค์` : "";
  const text = baht ? `${baht}บาท${satang || "ถ้วน"}` : satang || "ศูนย์บาทถ้วน";
  return (neg ? "ลบ" : "") + text;
}
