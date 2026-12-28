import type { WorkCategory } from "@/lib/works";

// ชื่อหมวดผลงานบนหน้าเว็บ (จากข้อความ CMS หน้า ผลงาน > รายการผลงาน)
type Labels = Record<"catOnsite" | "catMechanical" | "catUpgrade" | "catRepair" | "catInspection" | "catTraining", string>;
const KEY: Record<WorkCategory, keyof Labels> = {
  onsite: "catOnsite",
  mechanical: "catMechanical",
  upgrade: "catUpgrade",
  repair: "catRepair",
  inspection: "catInspection",
  training: "catTraining",
};

export const workCategoryLabel = (labels: Labels, c: WorkCategory) => labels[KEY[c]] ?? "";
