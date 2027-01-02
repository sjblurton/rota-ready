BEGIN;
SET LOCAL lock_timeout = '5s';
DELETE FROM "department_access"
USING "departments"
WHERE "department_access"."department_id" = "departments"."id" AND "departments"."archived_at" IS NOT NULL;
COMMIT;
