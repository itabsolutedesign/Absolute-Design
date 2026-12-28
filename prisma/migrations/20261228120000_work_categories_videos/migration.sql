-- ผลงาน: หมวดตาม Demo V148 (5 หมวด + อบรม) และคลิปวิดีโอ
-- control (งานปรับปรุงระบบ) → upgrade (งานปรับปรุงและอัปเกรด): งาน PLC Siemens S5 → S7-300 เดิมอยู่หมวดนี้
ALTER TYPE "WorkCategory" RENAME VALUE 'control' TO 'upgrade';
ALTER TYPE "WorkCategory" ADD VALUE IF NOT EXISTS 'onsite';
ALTER TYPE "WorkCategory" ADD VALUE IF NOT EXISTS 'mechanical';
ALTER TYPE "WorkCategory" ADD VALUE IF NOT EXISTS 'inspection';
ALTER TYPE "WorkCategory" ADD VALUE IF NOT EXISTS 'training';

ALTER TABLE "works" ADD COLUMN "videos" JSONB NOT NULL DEFAULT '[]';
