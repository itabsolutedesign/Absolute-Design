-- หัก ณ ที่จ่าย: % และยอดภาษีที่หักในเอกสาร + แบบ ภ.ง.ด. + รายการเงินได้ (50 ทวิ)
-- เพิ่มคอลัมน์/ตารางใหม่เท่านั้น ไม่แก้ข้อมูลเดิม

-- AlterTable
ALTER TABLE "cc_documents" ADD COLUMN "whtRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN "whtAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "whtForm" TEXT;

-- CreateTable
CREATE TABLE "cc_wht_lines" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "lineNo" INTEGER NOT NULL,
    "incomeType" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "rate" DECIMAL(5,2) NOT NULL,
    "tax" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "cc_wht_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cc_wht_lines_documentId_idx" ON "cc_wht_lines"("documentId");

-- AddForeignKey
ALTER TABLE "cc_wht_lines" ADD CONSTRAINT "cc_wht_lines_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "cc_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
