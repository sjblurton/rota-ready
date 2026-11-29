BEGIN;
SET LOCAL lock_timeout = '5s';

DROP TRIGGER "staff_members_usual_role_from_text" ON "staff_members";
DROP TRIGGER "staff_members_can_work_usual_role" ON "staff_members";
DROP TRIGGER "shifts_role_from_text" ON "shifts";

-- squawk-ignore ban-drop-function
DROP FUNCTION private.usual_role_from_text();
-- squawk-ignore ban-drop-function
DROP FUNCTION private.can_work_usual_role();
-- squawk-ignore ban-drop-function
DROP FUNCTION private.shift_role_from_text();

DELETE FROM "staff_member_roles" r
USING "staff_members" s
WHERE s."id" = r."staff_member_id" AND r."role_id" <> s."usual_role_id";

-- AlterTable
-- squawk-ignore ban-drop-column
ALTER TABLE "staff_members" DROP COLUMN "role";

-- AlterTable
-- squawk-ignore ban-drop-column
ALTER TABLE "shifts" DROP COLUMN "role";

COMMIT;
