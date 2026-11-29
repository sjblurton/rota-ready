BEGIN;
SET LOCAL lock_timeout = '5s';

INSERT INTO "roles" ("id", "venue_id", "name", "name_key")
SELECT gen_random_uuid(), "venue_id", mode() WITHIN GROUP (ORDER BY btrim("role")), lower(btrim("role"))
FROM "staff_members"
WHERE "usual_role_id" IS NULL
GROUP BY "venue_id", lower(btrim("role"))
ON CONFLICT ("venue_id", "name_key") DO NOTHING;

UPDATE "staff_members" s
SET "usual_role_id" = r."id"
FROM "roles" r
WHERE s."usual_role_id" IS NULL AND r."venue_id" = s."venue_id" AND r."name_key" = lower(btrim(s."role"));

INSERT INTO "staff_member_roles" ("staff_member_id", "role_id")
SELECT "id", "usual_role_id" FROM "staff_members"
WHERE "usual_role_id" IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO "roles" ("id", "venue_id", "name", "name_key")
SELECT gen_random_uuid(), "venue_id", mode() WITHIN GROUP (ORDER BY btrim("role")), lower(btrim("role"))
FROM "shifts"
WHERE "role_id" IS NULL AND btrim("role") <> ''
GROUP BY "venue_id", lower(btrim("role"))
ON CONFLICT ("venue_id", "name_key") DO NOTHING;

UPDATE "shifts" s
SET "role_id" = r."id"
FROM "roles" r
WHERE s."role_id" IS NULL AND btrim(s."role") <> '' AND r."venue_id" = s."venue_id" AND r."name_key" = lower(btrim(s."role"));

UPDATE "shifts" s
SET "role_id" = m."usual_role_id"
FROM "staff_members" m
WHERE s."role_id" IS NULL AND m."id" = s."staff_member_id";

DROP TRIGGER "staff_members_usual_role_from_text" ON "staff_members";

CREATE TRIGGER "staff_members_usual_role_from_text"
  BEFORE INSERT OR UPDATE OF "role" ON "staff_members"
  FOR EACH ROW
  WHEN (NEW."role" IS NOT NULL)
  EXECUTE FUNCTION private.usual_role_from_text();

CREATE OR REPLACE FUNCTION private.shift_role_from_text()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW."role_id" IS NOT NULL THEN
    RETURN NEW;
  END IF;
  IF coalesce(btrim(NEW."role"), '') = '' THEN
    SELECT "usual_role_id" INTO NEW."role_id"
    FROM "staff_members"
    WHERE "id" = NEW."staff_member_id";
    RETURN NEW;
  END IF;
  IF EXISTS (
    SELECT 1 FROM "roles"
    WHERE "id" = NEW."role_id" AND "name_key" = lower(btrim(NEW."role"))
  ) THEN
    RETURN NEW;
  END IF;
  INSERT INTO "roles" ("id", "venue_id", "name", "name_key")
  VALUES (gen_random_uuid(), NEW."venue_id", btrim(NEW."role"), lower(btrim(NEW."role")))
  ON CONFLICT ("venue_id", "name_key") DO NOTHING;
  SELECT "id" INTO NEW."role_id"
  FROM "roles"
  WHERE "venue_id" = NEW."venue_id" AND "name_key" = lower(btrim(NEW."role"));
  RETURN NEW;
END;
$$;

DROP TRIGGER "shifts_role_from_text" ON "shifts";

CREATE TRIGGER "shifts_role_from_text"
  BEFORE INSERT OR UPDATE OF "role" ON "shifts"
  FOR EACH ROW
  EXECUTE FUNCTION private.shift_role_from_text();

-- squawk-ignore ban-drop-not-null
ALTER TABLE "staff_members" ALTER COLUMN "role" DROP NOT NULL;

ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_usual_role_id_not_null" CHECK ("usual_role_id" IS NOT NULL) NOT VALID;
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_role_id_not_null" CHECK ("role_id" IS NOT NULL) NOT VALID;

COMMIT;
