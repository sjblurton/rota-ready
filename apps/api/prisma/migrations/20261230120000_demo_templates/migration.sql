BEGIN;
SET LOCAL lock_timeout = '5s';
-- CreateTable
CREATE TABLE "demo_templates" (
    "week_start" DATE NOT NULL,
    "owner_user_id" UUID NOT NULL,
    "venue_id" UUID,
    "build_ms" DOUBLE PRECISION,
    "failed_at" TIMESTAMPTZ,

    CONSTRAINT "demo_templates_pkey" PRIMARY KEY ("week_start")
);

-- CreateIndex
CREATE UNIQUE INDEX "demo_templates_venue_id_key" ON "demo_templates"("venue_id");

-- AddForeignKey
ALTER TABLE "demo_templates" ADD CONSTRAINT "demo_templates_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;
