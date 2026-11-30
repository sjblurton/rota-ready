BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateTable
CREATE TABLE "special_days" (
    "id" UUID NOT NULL,
    "venue_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "special_days_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "special_day_periods" (
    "id" UUID NOT NULL,
    "special_day_id" UUID NOT NULL,
    "opens_at" TIME(0) NOT NULL,
    "closes_at" TIME(0) NOT NULL,

    CONSTRAINT "special_day_periods_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "special_days_venue_id_date_key" ON "special_days"("venue_id", "date");

-- CreateIndex
CREATE INDEX "special_day_periods_special_day_id_idx" ON "special_day_periods"("special_day_id");

-- AddForeignKey
ALTER TABLE "special_days" ADD CONSTRAINT "special_days_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "special_day_periods" ADD CONSTRAINT "special_day_periods_special_day_id_fkey" FOREIGN KEY ("special_day_id") REFERENCES "special_days"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
