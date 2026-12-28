import type { Work as DbWork } from "@/generated/prisma/client";
import { sanitizePhotos, sanitizeVideos, type Work } from "@/lib/works";

export const toWork = (w: DbWork): Work => ({
  id: w.id,
  slug: w.slug,
  category: w.category,
  title: w.title,
  titleEn: w.titleEn,
  description: w.description,
  descriptionEn: w.descriptionEn,
  outcome: w.outcome,
  outcomeEn: w.outcomeEn,
  machine: w.machine,
  machineEn: w.machineEn,
  coverUrl: w.coverUrl,
  beforeUrl: w.beforeUrl,
  afterUrl: w.afterUrl,
  photos: sanitizePhotos(w.photos),
  videos: sanitizeVideos(w.videos),
  isPublished: w.isPublished,
  sortOrder: w.sortOrder,
  showOnHome: w.showOnHome,
  homeOrder: w.homeOrder,
  createdAt: w.createdAt.toISOString(),
  updatedAt: w.updatedAt.toISOString(),
});

export const WORKS_TAG = "works";
