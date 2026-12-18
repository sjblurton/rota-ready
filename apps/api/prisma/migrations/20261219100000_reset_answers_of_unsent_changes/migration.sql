BEGIN;
SET LOCAL lock_timeout = '5s';

UPDATE "shifts"
SET "response" = 'pending', "decline_reason" = NULL, "responded_at" = NULL
FROM "rotas"
WHERE "rotas"."id" = "shifts"."rota_id"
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
