-- เอกสารหลายรายการ: รูปแบบราคา ส่วนลด ฐานหัก ณ ที่จ่าย · รายการ: หน่วย + อ้างอิงเอกสาร
-- เพิ่มคอลัมน์เท่านั้น ไม่แก้ข้อมูลเดิม

-- AlterTable
ALTER TABLE "cc_documents" ADD COLUMN "priceMode" TEXT NOT NULL DEFAULT 'EXCL',
ADD COLUMN "discountType" TEXT NOT NULL DEFAULT 'AMOUNT',
ADD COLUMN "discountValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "discount" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "grossAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "whtBase" DECIMAL(14,2);

-- AlterTable
ALTER TABLE "cc_document_items" ADD COLUMN "unit" TEXT,
ADD COLUMN "refDocumentId" TEXT;

-- CreateIndex
CREATE INDEX "cc_document_items_refDocumentId_idx" ON "cc_document_items"("refDocumentId");
