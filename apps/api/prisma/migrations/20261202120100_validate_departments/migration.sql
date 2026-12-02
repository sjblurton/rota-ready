BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE "roles" VALIDATE CONSTRAINT "roles_department_id_fkey";
ALTER TABLE "rotas" VALIDATE CONSTRAINT "rotas_department_id_fkey";
ALTER TABLE "shifts" VALIDATE CONSTRAINT "shifts_department_id_fkey";

ALTER TABLE "roles" VALIDATE CONSTRAINT "roles_department_id_not_null";
ALTER TABLE "roles" ALTER COLUMN "department_id" SET NOT NULL;
-- squawk-ignore ban-drop-constraint
ALTER TABLE "roles" DROP CONSTRAINT "roles_department_id_not_null";

ALTER TABLE "rotas" VALIDATE CONSTRAINT "rotas_department_id_not_null";
ALTER TABLE "rotas" ALTER COLUMN "department_id" SET NOT NULL;
-- squawk-ignore ban-drop-constraint
ALTER TABLE "rotas" DROP CONSTRAINT "rotas_department_id_not_null";

ALTER TABLE "shifts" VALIDATE CONSTRAINT "shifts_department_id_not_null";
ALTER TABLE "shifts" ALTER COLUMN "department_id" SET NOT NULL;
-- squawk-ignore ban-drop-constraint
ALTER TABLE "shifts" DROP CONSTRAINT "shifts_department_id_not_null";

COMMIT;
