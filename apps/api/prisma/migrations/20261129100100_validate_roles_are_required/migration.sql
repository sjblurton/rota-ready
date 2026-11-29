BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE "staff_members" VALIDATE CONSTRAINT "staff_members_usual_role_id_fkey";
ALTER TABLE "shifts" VALIDATE CONSTRAINT "shifts_role_id_fkey";

ALTER TABLE "staff_members" VALIDATE CONSTRAINT "staff_members_usual_role_id_not_null";
ALTER TABLE "staff_members" ALTER COLUMN "usual_role_id" SET NOT NULL;
-- squawk-ignore ban-drop-constraint
ALTER TABLE "staff_members" DROP CONSTRAINT "staff_members_usual_role_id_not_null";

ALTER TABLE "shifts" VALIDATE CONSTRAINT "shifts_role_id_not_null";
ALTER TABLE "shifts" ALTER COLUMN "role_id" SET NOT NULL;
-- squawk-ignore ban-drop-constraint
ALTER TABLE "shifts" DROP CONSTRAINT "shifts_role_id_not_null";

COMMIT;
