BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "usage_kind" AS ENUM ('page_view', 'event');

-- CreateTable
CREATE TABLE "usage_records" (
    "id" UUID NOT NULL,
    "kind" "usage_kind" NOT NULL,
    "name" TEXT,
    "screen" TEXT,
    "venue_id" UUID,
    "user_id" UUID,
    "plan" "plan",
    "occurred_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "usage_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "usage_records_occurred_at_idx" ON "usage_records"("occurred_at");

-- CreateIndex
CREATE INDEX "usage_records_venue_id_occurred_at_idx" ON "usage_records"("venue_id", "occurred_at");

-- CreateIndex
CREATE INDEX "usage_records_user_id_idx" ON "usage_records"("user_id");

-- AddForeignKey
ALTER TABLE "usage_records" ADD CONSTRAINT "usage_records_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usage_records" ADD CONSTRAINT "usage_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
