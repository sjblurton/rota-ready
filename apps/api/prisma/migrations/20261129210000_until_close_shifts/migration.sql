BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "shifts" ADD COLUMN     "until_close" BOOLEAN NOT NULL DEFAULT false;

COMMIT;
