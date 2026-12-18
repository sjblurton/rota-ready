BEGIN;
SET LOCAL lock_timeout = '5s';

-- squawk-ignore ban-drop-constraint
ALTER TABLE "staff_members" DROP CONSTRAINT "staff_members_email_iff_active";

ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_archived_has_no_email" CHECK ("archived_at" IS NULL OR "email" IS NULL) NOT VALID;

COMMIT;
