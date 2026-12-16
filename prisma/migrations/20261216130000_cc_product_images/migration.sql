-- รูปสินค้าหลายรูป: imageId (รูปเดียว) → imageIds (รูปแรก = รูปหลัก)
ALTER TABLE "cc_products" ADD COLUMN "imageIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
UPDATE "cc_products" SET "imageIds" = ARRAY["imageId"] WHERE "imageId" IS NOT NULL;
ALTER TABLE "cc_products" DROP COLUMN "imageId";
