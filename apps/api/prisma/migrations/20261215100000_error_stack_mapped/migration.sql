BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "error_occurrences" ADD COLUMN     "stack_mapped" BOOLEAN NOT NULL DEFAULT false;

COMMIT;
