BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
-- squawk-ignore ban-drop-column
ALTER TABLE "venues" DROP COLUMN "close_down_minutes";

DROP TRIGGER "opening_periods_department_from_venue" ON "opening_periods";

COMMIT;
