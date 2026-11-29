BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "shift_removals" ADD COLUMN     "until_close" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "shifts" ADD COLUMN     "notified_until_close" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "previous_until_close" BOOLEAN NOT NULL DEFAULT false;

UPDATE "shifts" SET "notified_until_close" = true WHERE "until_close" AND "notified_staff_member_id" IS NOT NULL;

COMMIT;
