BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateTable
CREATE TABLE "unavailable_dates" (
    "id" UUID NOT NULL,
    "staff_member_id" UUID NOT NULL,
    "first_date" DATE NOT NULL,
    "last_date" DATE NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "unavailable_dates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "unavailable_dates_staff_member_id_last_date_idx" ON "unavailable_dates"("staff_member_id", "last_date");

-- AddForeignKey
ALTER TABLE "unavailable_dates" ADD CONSTRAINT "unavailable_dates_staff_member_id_fkey" FOREIGN KEY ("staff_member_id") REFERENCES "staff_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "unavailable_dates" ADD CONSTRAINT "unavailable_dates_in_order" CHECK ("last_date" >= "first_date");

COMMIT;
