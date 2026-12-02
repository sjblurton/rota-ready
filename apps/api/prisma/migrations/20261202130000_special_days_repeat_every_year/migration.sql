BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "special_days" ADD COLUMN     "repeats_every_year" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "repeats_until" DATE;

COMMIT;
