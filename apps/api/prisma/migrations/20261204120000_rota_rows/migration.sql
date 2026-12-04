BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateTable
CREATE TABLE "rota_rows" (
    "rota_id" UUID NOT NULL,
    "staff_member_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rota_rows_pkey" PRIMARY KEY ("rota_id","staff_member_id")
);

-- CreateIndex
CREATE INDEX "rota_rows_staff_member_id_idx" ON "rota_rows"("staff_member_id");

-- AddForeignKey
ALTER TABLE "rota_rows" ADD CONSTRAINT "rota_rows_rota_id_fkey" FOREIGN KEY ("rota_id") REFERENCES "rotas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_rows" ADD CONSTRAINT "rota_rows_staff_member_id_fkey" FOREIGN KEY ("staff_member_id") REFERENCES "staff_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "rota_rows" ("rota_id", "staff_member_id")
SELECT "rota_id", "staff_member_id" FROM "shifts"
UNION
SELECT "rota_id", "notified_staff_member_id" FROM "shifts" WHERE "notified_staff_member_id" IS NOT NULL
ON CONFLICT DO NOTHING;

WITH "current_weeks" AS (
  SELECT d."id" AS "department_id", date_trunc('week', now() AT TIME ZONE v."time_zone")::date AS "week_start"
  FROM "departments" d
  JOIN "venues" v ON v."id" = d."venue_id"
),
"latest_before_a_missing_current_week" AS (
  SELECT DISTINCT ON (r."department_id") r."id"
  FROM "rotas" r
  JOIN "current_weeks" c ON c."department_id" = r."department_id"
  WHERE r."week_start" < c."week_start"
    AND NOT EXISTS (
      SELECT 1 FROM "rotas" cur WHERE cur."department_id" = c."department_id" AND cur."week_start" = c."week_start"
    )
  ORDER BY r."department_id", r."week_start" DESC
),
"rotas_to_fill" AS (
  SELECT r."id" FROM "rotas" r
  JOIN "current_weeks" c ON c."department_id" = r."department_id"
  WHERE r."week_start" >= c."week_start"
  UNION
  SELECT "id" FROM "latest_before_a_missing_current_week"
)
INSERT INTO "rota_rows" ("rota_id", "staff_member_id")
SELECT r."id", sm."id"
FROM "rotas_to_fill" f
JOIN "rotas" r ON r."id" = f."id"
JOIN "staff_members" sm ON sm."venue_id" = r."venue_id" AND sm."archived_at" IS NULL
ON CONFLICT DO NOTHING;

COMMIT;
