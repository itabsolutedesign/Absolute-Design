-- งาน: สถานะเพิ่ม + ส่งมอบ + ประวัติ · เอกสาร: สถานะตามชนิด · Service Report แบบละเอียด
-- เพิ่มค่า enum / คอลัมน์ / ตารางใหม่เท่านั้น ไม่แก้ข้อมูลเดิม

-- AlterEnum
ALTER TYPE "cc_job_status" ADD VALUE 'APPROVED';
ALTER TYPE "cc_job_status" ADD VALUE 'ORDERING';
ALTER TYPE "cc_job_status" ADD VALUE 'WAITING_PARTS';
ALTER TYPE "cc_job_status" ADD VALUE 'READY_TO_SHIP';

-- AlterEnum
ALTER TYPE "cc_doc_status" ADD VALUE 'AWAITING_PAYMENT';
ALTER TYPE "cc_doc_status" ADD VALUE 'REJECTED';

-- AlterTable
ALTER TABLE "cc_documents" ADD COLUMN "paidAmount" DECIMAL(14,2),
ADD COLUMN "payChannel" TEXT;

-- AlterTable
ALTER TABLE "cc_jobs" ADD COLUMN "deliveryNumber" TEXT,
ADD COLUMN "receivedAt" DATE,
ADD COLUMN "receiver" TEXT,
ADD COLUMN "deliveryNote" TEXT;

-- AlterTable
ALTER TABLE "cc_service_reports" ADD COLUMN "mode" TEXT NOT NULL DEFAULT 'scan',
ADD COLUMN "machineName" TEXT,
ADD COLUMN "machineSerial" TEXT,
ADD COLUMN "machineType" TEXT,
ADD COLUMN "location" TEXT,
ADD COLUMN "engineer" TEXT,
ADD COLUMN "duration" TEXT,
ADD COLUMN "machineStatus" TEXT,
ADD COLUMN "serviceType" TEXT,
ADD COLUMN "work" TEXT,
ADD COLUMN "recommendation" TEXT,
ADD COLUMN "warrantyStart" DATE,
ADD COLUMN "warrantyMonths" INTEGER,
ADD COLUMN "warrantyTerms" TEXT,
ADD COLUMN "printWarranty" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "caseType" TEXT,
ADD COLUMN "previousReportId" TEXT,
ADD COLUMN "jobId" TEXT;

-- CreateTable
CREATE TABLE "cc_job_events" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" TEXT NOT NULL,
    "fromValue" TEXT,
    "toValue" TEXT,
    "note" TEXT,
    "actorEmail" TEXT,

    CONSTRAINT "cc_job_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cc_job_events_jobId_at_idx" ON "cc_job_events"("jobId", "at");

-- AddForeignKey
ALTER TABLE "cc_job_events" ADD CONSTRAINT "cc_job_events_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "cc_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_service_reports" ADD CONSTRAINT "cc_service_reports_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "cc_jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
