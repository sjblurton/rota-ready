BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateIndex
CREATE UNIQUE INDEX "rotas_department_id_week_start_key" ON "rotas"("department_id", "week_start");

-- CreateIndex
CREATE INDEX "rotas_venue_id_week_start_idx" ON "rotas"("venue_id", "week_start");

-- DropIndex
-- squawk-ignore require-concurrent-index-deletion
DROP INDEX "rotas_venue_id_week_start_key";

INSERT INTO "rotas" ("id", "venue_id", "department_id", "week_start", "status", "published_at")
SELECT DISTINCT ON (s."department_id", r."week_start")
  gen_random_uuid(), r."venue_id", s."department_id", r."week_start", r."status", r."published_at"
FROM "shifts" s
JOIN "rotas" r ON r."id" = s."rota_id"
WHERE s."department_id" <> r."department_id"
ON CONFLICT ("department_id", "week_start") DO NOTHING;

UPDATE "shifts" s
SET "rota_id" = own."id"
FROM "rotas" r, "rotas" own
WHERE r."id" = s."rota_id"
  AND s."department_id" <> r."department_id"
  AND own."department_id" = s."department_id"
  AND own."week_start" = r."week_start";

COMMIT;
