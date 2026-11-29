BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
-- squawk-ignore prefer-bigint-over-int
ALTER TABLE "venues" ADD COLUMN     "close_down_minutes" INTEGER NOT NULL DEFAULT 60;

-- CreateTable
CREATE TABLE "opening_periods" (
    "id" UUID NOT NULL,
    "venue_id" UUID NOT NULL,
    -- squawk-ignore prefer-bigint-over-smallint
    "weekday" SMALLINT NOT NULL,
    "opens_at" TIME(0) NOT NULL,
    "closes_at" TIME(0) NOT NULL,

    CONSTRAINT "opening_periods_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "opening_periods_venue_id_weekday_idx" ON "opening_periods"("venue_id", "weekday");

-- AddForeignKey
ALTER TABLE "opening_periods" ADD CONSTRAINT "opening_periods_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
