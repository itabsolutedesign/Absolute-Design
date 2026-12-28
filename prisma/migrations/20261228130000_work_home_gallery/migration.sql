-- เลือกผลงานขึ้นแกลเลอรีหน้าแรก + ลำดับหน้าแรก (Demo V148 ข้อ 3)
ALTER TABLE "works" ADD COLUMN "showOnHome" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "works" ADD COLUMN "homeOrder" INTEGER NOT NULL DEFAULT 0;
