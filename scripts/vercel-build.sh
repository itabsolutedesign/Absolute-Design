#!/usr/bin/env bash
# Build บน Vercel (vercel.json → buildCommand)
# - production: prisma migrate deploy ก่อน build (ใช้ DATABASE_URL / DIRECT_URL จาก Environment Variables ของ Vercel
#   prisma.config.ts ตัด "-pooler" ของ Neon ให้เอง) — ใช้เฉพาะ migration ที่ยังไม่ได้ใช้ ไม่ reset ไม่ถามคำถาม
# - preview / development: ไม่ migrate (กัน branch ที่ยังไม่ merge ไปแก้ฐานข้อมูล production)
set -euo pipefail
npx prisma generate
if [ "${VERCEL_ENV:-}" = "production" ]; then
  echo "▶ prisma migrate deploy (VERCEL_ENV=production)"
  npx prisma migrate deploy
else
  echo "▶ ข้าม prisma migrate deploy (VERCEL_ENV=${VERCEL_ENV:-ไม่ได้ตั้ง})"
fi
npx next build
