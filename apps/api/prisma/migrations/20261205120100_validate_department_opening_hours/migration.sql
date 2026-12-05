BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE "opening_periods" VALIDATE CONSTRAINT "opening_periods_department_id_fkey";

ALTER TABLE "opening_periods" VALIDATE CONSTRAINT "opening_periods_department_id_not_null";
ALTER TABLE "opening_periods" ALTER COLUMN "department_id" SET NOT NULL;
-- squawk-ignore ban-drop-constraint
ALTER TABLE "opening_periods" DROP CONSTRAINT "opening_periods_department_id_not_null";

COMMIT;
