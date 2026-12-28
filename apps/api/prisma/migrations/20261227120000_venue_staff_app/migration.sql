BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "venues" ADD COLUMN     "app_letters" TEXT,
ADD COLUMN     "app_name" TEXT;

COMMIT;
