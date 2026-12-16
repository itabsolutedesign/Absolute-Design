// URL รูปสินค้าในระบบควบคุมบริษัท (ต้องล็อกอิน) — ?m= = id รูปในตาราง media (เปลี่ยนเมื่ออัปโหลดใหม่ จึงแคชได้)
export const productImageUrl = (productId: string, mediaId: string) => `/api/control-company/products/${productId}/image?m=${mediaId}`;
