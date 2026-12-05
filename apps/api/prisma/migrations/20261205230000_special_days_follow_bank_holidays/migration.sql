BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "special_days" ADD COLUMN     "follows_bank_holiday" TEXT;

COMMIT;
