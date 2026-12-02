BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "roles" ADD COLUMN     "department_id" UUID;

-- AlterTable
ALTER TABLE "rotas" ADD COLUMN     "department_id" UUID;

-- AlterTable
ALTER TABLE "shifts" ADD COLUMN     "department_id" UUID;

-- CreateTable
CREATE TABLE "departments" (
    "id" UUID NOT NULL,
    "venue_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "name_key" TEXT NOT NULL,
    "archived_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "departments_venue_id_name_key_key" ON "departments"("venue_id", "name_key");

-- CreateIndex
CREATE INDEX "roles_department_id_idx" ON "roles"("department_id");

-- CreateIndex
CREATE INDEX "rotas_department_id_idx" ON "rotas"("department_id");

-- CreateIndex
CREATE INDEX "shifts_department_id_idx" ON "shifts"("department_id");

-- AddForeignKey
ALTER TABLE "rotas" ADD CONSTRAINT "rotas_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;

-- AddForeignKey
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "departments" ("id", "venue_id", "name", "name_key")
SELECT gen_random_uuid(), "id", 'Main', 'main' FROM "venues";

UPDATE "roles" r
SET "department_id" = d."id"
FROM "departments" d
WHERE d."venue_id" = r."venue_id";

UPDATE "rotas" r
SET "department_id" = d."id"
FROM "departments" d
WHERE d."venue_id" = r."venue_id";

UPDATE "shifts" s
SET "department_id" = r."department_id"
FROM "roles" r
WHERE r."id" = s."role_id";

CREATE FUNCTION private.first_department_of_venue(venue uuid)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  found uuid;
BEGIN
  INSERT INTO "departments" ("id", "venue_id", "name", "name_key")
  SELECT gen_random_uuid(), venue, 'Main', 'main'
  WHERE NOT EXISTS (SELECT 1 FROM "departments" WHERE "venue_id" = venue)
  ON CONFLICT ("venue_id", "name_key") DO NOTHING;
  SELECT "id" INTO found
  FROM "departments"
  WHERE "venue_id" = venue
  ORDER BY "archived_at" IS NOT NULL, "created_at", "id"
  LIMIT 1;
  RETURN found;
END;
$$;

CREATE FUNCTION private.venue_starts_with_a_department()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM private.first_department_of_venue(NEW."id");
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "venues_start_with_a_department"
  AFTER INSERT ON "venues"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION private.venue_starts_with_a_department();

CREATE FUNCTION private.department_from_venue()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW."department_id" := private.first_department_of_venue(NEW."venue_id");
  RETURN NEW;
END;
$$;

CREATE TRIGGER "roles_department_from_venue"
  BEFORE INSERT ON "roles"
  FOR EACH ROW
  WHEN (NEW."department_id" IS NULL)
  EXECUTE FUNCTION private.department_from_venue();

CREATE TRIGGER "rotas_department_from_venue"
  BEFORE INSERT ON "rotas"
  FOR EACH ROW
  WHEN (NEW."department_id" IS NULL)
  EXECUTE FUNCTION private.department_from_venue();

CREATE FUNCTION private.shift_department_from_role()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  SELECT "department_id" INTO NEW."department_id"
  FROM "roles"
  WHERE "id" = NEW."role_id";
  RETURN NEW;
END;
$$;

CREATE TRIGGER "shifts_department_from_role"
  BEFORE INSERT ON "shifts"
  FOR EACH ROW
  WHEN (NEW."department_id" IS NULL)
  EXECUTE FUNCTION private.shift_department_from_role();

ALTER TABLE "roles" ADD CONSTRAINT "roles_department_id_not_null" CHECK ("department_id" IS NOT NULL) NOT VALID;
ALTER TABLE "rotas" ADD CONSTRAINT "rotas_department_id_not_null" CHECK ("department_id" IS NOT NULL) NOT VALID;
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_department_id_not_null" CHECK ("department_id" IS NOT NULL) NOT VALID;

COMMIT;
