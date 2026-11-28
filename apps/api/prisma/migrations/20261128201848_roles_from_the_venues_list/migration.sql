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

-- CreateFunction
CREATE FUNCTION private.fill_roles_from_text(only_venue_id UUID DEFAULT NULL)
RETURNS void
LANGUAGE sql
AS $$
  INSERT INTO "roles" ("id", "venue_id", "name", "name_key")
  SELECT gen_random_uuid(), "venue_id", mode() WITHIN GROUP (ORDER BY btrim("role")), lower(btrim("role"))
  FROM "staff_members"
  WHERE "usual_role_id" IS NULL AND (only_venue_id IS NULL OR "venue_id" = only_venue_id)
  GROUP BY "venue_id", lower(btrim("role"))
  ON CONFLICT ("venue_id", "name_key") DO NOTHING;

  INSERT INTO "staff_member_roles" ("staff_member_id", "role_id")
  SELECT s."id", r."id"
  FROM "staff_members" s
  JOIN "roles" r ON r."venue_id" = s."venue_id" AND r."name_key" = lower(btrim(s."role"))
  WHERE s."usual_role_id" IS NULL AND (only_venue_id IS NULL OR s."venue_id" = only_venue_id)
  ON CONFLICT DO NOTHING;

  UPDATE "staff_members" s
  SET "usual_role_id" = r."id"
  FROM "roles" r
  WHERE s."usual_role_id" IS NULL
    AND (only_venue_id IS NULL OR s."venue_id" = only_venue_id)
    AND r."venue_id" = s."venue_id"
    AND r."name_key" = lower(btrim(s."role"));
$$;

-- Backfill
SELECT private.fill_roles_from_text();

COMMIT;
