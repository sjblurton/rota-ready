BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
-- squawk-ignore prefer-bigint-over-int
ALTER TABLE "departments" ADD COLUMN     "close_down_minutes" INTEGER NOT NULL DEFAULT 60;

-- AlterTable
ALTER TABLE "opening_periods" ADD COLUMN     "department_id" UUID;

-- CreateIndex
CREATE INDEX "opening_periods_department_id_weekday_idx" ON "opening_periods"("department_id", "weekday");

-- AddForeignKey
ALTER TABLE "opening_periods" ADD CONSTRAINT "opening_periods_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE NOT VALID;

UPDATE "departments" d
SET "close_down_minutes" = v."close_down_minutes"
FROM "venues" v
WHERE v."id" = d."venue_id";

INSERT INTO "opening_periods" ("id", "venue_id", "department_id", "weekday", "opens_at", "closes_at")
SELECT gen_random_uuid(), p."venue_id", d."id", p."weekday", p."opens_at", p."closes_at"
FROM "opening_periods" p
JOIN "departments" d ON d."venue_id" = p."venue_id"
WHERE p."department_id" IS NULL
  AND d."id" <> private.first_department_of_venue(p."venue_id");

UPDATE "opening_periods"
SET "department_id" = private.first_department_of_venue("venue_id")
WHERE "department_id" IS NULL;

CREATE TRIGGER "opening_periods_department_from_venue"
  BEFORE INSERT ON "opening_periods"
  FOR EACH ROW
  WHEN (NEW."department_id" IS NULL)
  EXECUTE FUNCTION private.department_from_venue();

ALTER TABLE "opening_periods" ADD CONSTRAINT "opening_periods_department_id_not_null" CHECK ("department_id" IS NOT NULL) NOT VALID;

COMMIT;
