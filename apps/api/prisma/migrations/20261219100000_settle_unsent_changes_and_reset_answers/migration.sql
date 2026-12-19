BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TEMPORARY TABLE "unsent_changes_of_archived_departments" ON COMMIT DROP AS
SELECT
  "shifts"."id" AS "shift_id",
  "shifts"."deleted_at" IS NULL AS "is_live",
  (
    "shifts"."notified_staff_member_id" IS NOT NULL
    AND "shifts"."notified_starts_at" IS NOT NULL
    AND "shifts"."notified_ends_at" IS NOT NULL
  ) AS "was_notified"
FROM "shifts"
JOIN "rotas" ON "rotas"."id" = "shifts"."rota_id"
JOIN "departments" ON "departments"."id" = "rotas"."department_id"
WHERE "rotas"."status" = 'published'
  AND "departments"."archived_at" IS NOT NULL;

DELETE FROM "unsent_changes_of_archived_departments" AS "unsent"
USING "shifts"
WHERE "shifts"."id" = "unsent"."shift_id"
  AND NOT (
    (
      "unsent"."is_live"
      AND (
        NOT "unsent"."was_notified"
        OR "shifts"."notified_staff_member_id" <> "shifts"."staff_member_id"
        OR "shifts"."notified_starts_at" <> "shifts"."starts_at"
        OR (
          CASE
            WHEN "shifts"."notified_until_close" OR "shifts"."until_close"
              THEN "shifts"."notified_until_close" <> "shifts"."until_close"
            ELSE "shifts"."notified_ends_at" <> "shifts"."ends_at"
          END
        )
      )
    )
    OR (
      "unsent"."was_notified"
      AND (NOT "unsent"."is_live" OR "shifts"."notified_staff_member_id" <> "shifts"."staff_member_id")
    )
  );

INSERT INTO "shift_removals" ("id", "shift_id", "staff_member_id", "starts_at", "ends_at", "until_close")
SELECT
  gen_random_uuid(),
  "shifts"."id",
  "shifts"."notified_staff_member_id",
  "shifts"."notified_starts_at",
  "shifts"."notified_ends_at",
  "shifts"."notified_until_close"
FROM "shifts"
JOIN "unsent_changes_of_archived_departments" AS "unsent" ON "unsent"."shift_id" = "shifts"."id"
WHERE "unsent"."was_notified"
  AND (NOT "unsent"."is_live" OR "shifts"."notified_staff_member_id" <> "shifts"."staff_member_id")
ON CONFLICT ("shift_id", "staff_member_id")
DO UPDATE SET
  "starts_at" = EXCLUDED."starts_at",
  "ends_at" = EXCLUDED."ends_at",
  "until_close" = EXCLUDED."until_close";

UPDATE "shifts"
SET
  "previous_staff_member_id" = CASE WHEN "unsent"."was_notified" THEN "shifts"."notified_staff_member_id" END,
  "previous_starts_at" = CASE WHEN "unsent"."was_notified" THEN "shifts"."notified_starts_at" END,
  "previous_ends_at" = CASE WHEN "unsent"."was_notified" THEN "shifts"."notified_ends_at" END,
  "previous_until_close" = CASE WHEN "unsent"."was_notified" THEN "shifts"."notified_until_close" ELSE false END,
  "notified_staff_member_id" = CASE WHEN "unsent"."is_live" THEN "shifts"."staff_member_id" END,
  "notified_starts_at" = CASE WHEN "unsent"."is_live" THEN "shifts"."starts_at" END,
  "notified_ends_at" = CASE WHEN "unsent"."is_live" THEN "shifts"."ends_at" END,
  "notified_until_close" = "unsent"."is_live" AND "shifts"."until_close",
  "response" = CASE WHEN "unsent"."is_live" THEN 'pending'::"shift_response" ELSE "shifts"."response" END,
  "decline_reason" = CASE WHEN "unsent"."is_live" THEN NULL ELSE "shifts"."decline_reason" END,
  "responded_at" = CASE WHEN "unsent"."is_live" THEN NULL ELSE "shifts"."responded_at" END
FROM "unsent_changes_of_archived_departments" AS "unsent"
WHERE "unsent"."shift_id" = "shifts"."id";

UPDATE "shifts"
SET "response" = 'pending', "decline_reason" = NULL, "responded_at" = NULL
FROM "rotas", "departments"
WHERE "rotas"."id" = "shifts"."rota_id"
  AND "departments"."id" = "rotas"."department_id"
  AND "departments"."archived_at" IS NULL
  AND "rotas"."status" = 'published'
  AND ("shifts"."response" <> 'pending' OR "shifts"."decline_reason" IS NOT NULL OR "shifts"."responded_at" IS NOT NULL)
  AND (
    "shifts"."notified_staff_member_id" IS NULL
    OR "shifts"."notified_staff_member_id" <> "shifts"."staff_member_id"
    OR "shifts"."notified_starts_at" <> "shifts"."starts_at"
    OR "shifts"."notified_until_close" <> "shifts"."until_close"
    OR (NOT "shifts"."until_close" AND "shifts"."notified_ends_at" <> "shifts"."ends_at")
  );

COMMIT;
