BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "staff_members" ADD COLUMN     "usual_role_id" UUID;

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "venue_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "name_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_member_roles" (
    "staff_member_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,

    CONSTRAINT "staff_member_roles_pkey" PRIMARY KEY ("staff_member_id","role_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_venue_id_name_key_key" ON "roles"("venue_id", "name_key");

-- CreateIndex
CREATE INDEX "staff_member_roles_role_id_idx" ON "staff_member_roles"("role_id");

-- AddForeignKey
ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_usual_role_id_fkey" FOREIGN KEY ("usual_role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_member_roles" ADD CONSTRAINT "staff_member_roles_staff_member_id_fkey" FOREIGN KEY ("staff_member_id") REFERENCES "staff_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_member_roles" ADD CONSTRAINT "staff_member_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;


INSERT INTO "roles" ("id", "venue_id", "name", "name_key")
SELECT gen_random_uuid(), "venue_id", mode() WITHIN GROUP (ORDER BY btrim("role")), lower(btrim("role"))
FROM "staff_members"
GROUP BY "venue_id", lower(btrim("role"));

UPDATE "staff_members" s
SET "usual_role_id" = r."id"
FROM "roles" r
WHERE r."venue_id" = s."venue_id" AND r."name_key" = lower(btrim(s."role"));

INSERT INTO "staff_member_roles" ("staff_member_id", "role_id")
SELECT "id", "usual_role_id" FROM "staff_members";

CREATE FUNCTION private.usual_role_from_text()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "roles"
    WHERE "id" = NEW."usual_role_id" AND "name_key" = lower(btrim(NEW."role"))
  ) THEN
    RETURN NEW;
  END IF;
  INSERT INTO "roles" ("id", "venue_id", "name", "name_key")
  VALUES (gen_random_uuid(), NEW."venue_id", btrim(NEW."role"), lower(btrim(NEW."role")))
  ON CONFLICT ("venue_id", "name_key") DO NOTHING;
  SELECT "id" INTO NEW."usual_role_id"
  FROM "roles"
  WHERE "venue_id" = NEW."venue_id" AND "name_key" = lower(btrim(NEW."role"));
  RETURN NEW;
END;
$$;

CREATE TRIGGER "staff_members_usual_role_from_text"
  BEFORE INSERT OR UPDATE OF "role", "usual_role_id" ON "staff_members"
  FOR EACH ROW
  EXECUTE FUNCTION private.usual_role_from_text();

CREATE FUNCTION private.can_work_usual_role()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO "staff_member_roles" ("staff_member_id", "role_id")
  VALUES (NEW."id", NEW."usual_role_id")
  ON CONFLICT DO NOTHING;
  RETURN NULL;
END;
$$;

CREATE TRIGGER "staff_members_can_work_usual_role"
  AFTER INSERT OR UPDATE OF "usual_role_id" ON "staff_members"
  FOR EACH ROW
  EXECUTE FUNCTION private.can_work_usual_role();

COMMIT;
