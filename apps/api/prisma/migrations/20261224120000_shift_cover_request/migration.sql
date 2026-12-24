BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "shifts" ADD COLUMN     "cover_asked_at" TIMESTAMPTZ,
ADD COLUMN     "cover_reason" TEXT;

COMMIT;
