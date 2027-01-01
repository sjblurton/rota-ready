BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "staff_members" ADD COLUMN     "hours_version" INTEGER NOT NULL DEFAULT 1;

COMMIT;
