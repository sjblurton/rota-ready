BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateTable
CREATE TABLE "unavailable_every_week" (
    "id" UUID NOT NULL,
    "staff_member_id" UUID NOT NULL,
    "days" TEXT NOT NULL,
    "starts_at" TIME(0),
    "ends_at" TIME(0),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "unavailable_every_week_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "unavailable_every_week_staff_member_id_idx" ON "unavailable_every_week"("staff_member_id");

-- AddForeignKey
ALTER TABLE "unavailable_every_week" ADD CONSTRAINT "unavailable_every_week_staff_member_id_fkey" FOREIGN KEY ("staff_member_id") REFERENCES "staff_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "unavailable_every_week" ADD CONSTRAINT "unavailable_every_week_days_known" CHECK ("days" IN ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'monday_to_friday', 'every_day'));

ALTER TABLE "unavailable_every_week" ADD CONSTRAINT "unavailable_every_week_times_in_order" CHECK ("starts_at" IS NULL OR "ends_at" IS NULL OR "ends_at" > "starts_at");

COMMIT;
