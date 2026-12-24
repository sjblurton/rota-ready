BEGIN;
SET LOCAL lock_timeout = '5s';

UPDATE "shifts"
SET "response" = 'confirmed',
  "responded_at" = COALESCE("responded_at", now()),
  "cover_asked_at" = COALESCE("responded_at", now()),
  "cover_reason" = "decline_reason"
WHERE "response" = 'declined';

COMMIT;
