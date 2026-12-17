// Cloudflare Turnstile ฝั่งเบราว์เซอร์ (โหลดสคริปต์ครั้งเดียว ใช้ร่วมกันหลายฟอร์ม)
// แสดง widget เมื่อตั้ง NEXT_PUBLIC_TURNSTILE_SITE_KEY ตอน build · เซิร์ฟเวอร์ตรวจ token ด้วย lib/site/turnstile.ts
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
};
export const turnstileApi = () => (window as Window & { turnstile?: Turnstile }).turnstile;

export function loadTurnstile(): Promise<Turnstile> {
  return new Promise((resolve, reject) => {
    const ready = turnstileApi();
    if (ready) return resolve(ready);
    let el = document.getElementById("cf-turnstile-script") as HTMLScriptElement | null;
    if (!el) {
      el = document.createElement("script");
      el.id = "cf-turnstile-script";
      el.src = TURNSTILE_SRC;
      el.async = true;
      document.head.appendChild(el);
    }
    el.addEventListener("load", () => (turnstileApi() ? resolve(turnstileApi()!) : reject(new Error("turnstile"))), { once: true });
    el.addEventListener("error", () => reject(new Error("turnstile")), { once: true });
  });
}
