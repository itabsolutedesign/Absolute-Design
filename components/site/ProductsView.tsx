import type { Locale } from "@/lib/i18n";
import { lines } from "@/lib/cms/fields";
import { getSitePage } from "@/lib/cms/store";
import { href } from "@/lib/site/dictionary";
import { listProducts } from "@/lib/site/products";
import ProductsBrowser from "./ProductsBrowser";
import SiteMain from "./SiteMain";

// หน้ารวมสินค้า และหน้าหมวดหมู่ (/products/category/<slug>) ใช้โครงเดียวกัน
const c = { "data-astro-cid-wvoby4lr": "" };

export default async function ProductsView({
  lang,
  category,
  fresh = false,
}: {
  lang: Locale;
  fresh?: boolean;
  category?: { id: string; name: string; description: string };
}) {
  const [t, data] = await Promise.all([getSitePage("products", lang), listProducts(lang, fresh)]);
  const title = category ? `${t.page.categoryTitle} ${category.name}`.trim() : t.hero.title;
  const text = category ? category.description || t.hero.text : t.hero.text;
  return (
    <SiteMain>
      {/* ปก (Demo V148): คอมมีชั้นพื้นภาพนุ่มเต็มกว้าง + ภาพหลัก ~90% ขอบไล่จาง · มือถือใช้ภาพเต็มกว้าง (CSS product-cover-*) */}
      <section className="site-cover product-cover relative overflow-hidden py-12 sm:py-16 bg-slate-50" {...c}>
        {t.hero.image && (
          <div className="product-cover-media" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element -- ภาพพื้นหลังจาง ๆ */}
            <img className="product-cover-backdrop" src={t.hero.image} alt="" />
            {/* eslint-disable-next-line @next/next/no-img-element -- ภาพพื้นหลังจาง ๆ */}
            <img src={t.hero.image} alt="" className="product-cover-image absolute inset-0 w-full h-full object-cover opacity-[0.16]" {...c} />
          </div>
        )}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4 relative z-10" {...c}>
          <h1 className="products-fade text-3xl sm:text-5xl font-black text-slate-900 leading-tight font-['Prompt']" {...c}>
            {title}
          </h1>
          {text && (
            <p className="products-fade text-slate-600 text-sm sm:text-base max-w-3xl mx-auto font-['Prompt'] leading-relaxed font-medium" {...c}>
              {lines(text).map((line, i) => (
                <span key={i} className="block" {...c}>
                  {line}
                </span>
              ))}
            </p>
          )}
        </div>
      </section>
      {t.hero.notice && (
        <p className="ads-products-order-note" {...c}>
          {t.hero.notice}
        </p>
      )}
      <ProductsBrowser
        {...data}
        t={{ filter: t.filter, labels: t.labels, card: t.card, dialog: t.dialog }}
        locale={lang}
        contactHref={href(lang, "contact")}
        base={href(lang, "products")}
        initialCategory={category?.id}
      />
    </SiteMain>
  );
}
