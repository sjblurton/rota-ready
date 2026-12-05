BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
-- squawk-ignore prefer-bigint-over-int
ALTER TABLE "staff_members" ADD COLUMN "target_minutes" INTEGER;

-- AlterTable
-- squawk-ignore prefer-bigint-over-int
ALTER TABLE "staff_members" ADD COLUMN "maximum_minutes" INTEGER;

-- AlterTable
ALTER TABLE "staff_members" ADD COLUMN "note" TEXT;

COMMIT;
