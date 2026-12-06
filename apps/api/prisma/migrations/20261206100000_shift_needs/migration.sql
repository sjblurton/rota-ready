BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateTable
CREATE TABLE "shift_needs" (
    "id" UUID NOT NULL,
    "venue_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    -- squawk-ignore prefer-bigint-over-smallint
    "weekday" SMALLINT NOT NULL,
    "starts_at" TIME(0) NOT NULL,
    "ends_at" TIME(0),
    -- squawk-ignore prefer-bigint-over-smallint
    "headcount" SMALLINT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shift_needs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "shift_needs_venue_id_idx" ON "shift_needs"("venue_id");

-- CreateIndex
CREATE INDEX "shift_needs_role_id_weekday_idx" ON "shift_needs"("role_id", "weekday");

-- AddForeignKey
ALTER TABLE "shift_needs" ADD CONSTRAINT "shift_needs_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_needs" ADD CONSTRAINT "shift_needs_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "shift_needs" ADD CONSTRAINT "shift_needs_weekday" CHECK ("weekday" BETWEEN 1 AND 7);

ALTER TABLE "shift_needs" ADD CONSTRAINT "shift_needs_headcount" CHECK ("headcount" BETWEEN 1 AND 20);

ALTER TABLE "shift_needs" ADD CONSTRAINT "shift_needs_times" CHECK ("ends_at" IS DISTINCT FROM "starts_at");

COMMIT;
