BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE "shifts" ADD COLUMN     "role_id" UUID;

CREATE INDEX "shifts_role_id_idx" ON "shifts"("role_id");

ALTER TABLE "shifts" ADD CONSTRAINT "shifts_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;

INSERT INTO "roles" ("id", "venue_id", "name", "name_key")
SELECT gen_random_uuid(), "venue_id", mode() WITHIN GROUP (ORDER BY btrim("role")), lower(btrim("role"))
FROM "shifts"
WHERE btrim("role") <> ''
GROUP BY "venue_id", lower(btrim("role"))
ON CONFLICT ("venue_id", "name_key") DO NOTHING;

UPDATE "shifts" s
SET "role_id" = r."id"
FROM "roles" r
WHERE btrim(s."role") <> '' AND r."venue_id" = s."venue_id" AND r."name_key" = lower(btrim(s."role"));

UPDATE "shifts" s
SET "role_id" = m."usual_role_id"
FROM "staff_members" m
WHERE s."role_id" IS NULL AND m."id" = s."staff_member_id";

CREATE FUNCTION private.shift_role_from_text()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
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

CREATE TRIGGER "shifts_role_from_text"
  BEFORE INSERT OR UPDATE OF "role", "role_id", "staff_member_id" ON "shifts"
  FOR EACH ROW
  EXECUTE FUNCTION private.shift_role_from_text();

COMMIT;
