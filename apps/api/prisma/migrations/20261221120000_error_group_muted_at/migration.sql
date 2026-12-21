BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "error_groups" ADD COLUMN     "muted_at" TIMESTAMPTZ;

COMMIT;
