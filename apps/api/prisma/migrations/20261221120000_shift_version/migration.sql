BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
-- squawk-ignore prefer-bigint-over-int
ALTER TABLE "shifts" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

COMMIT;
