BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "roles" ADD COLUMN     "archived_at" TIMESTAMPTZ;

COMMIT;
