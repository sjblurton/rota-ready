BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "shifts" ADD COLUMN     "draft_run_id" UUID;

-- CreateTable
CREATE TABLE "draft_instructions" (
    "id" UUID NOT NULL,
    "venue_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "week_start" DATE NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "draft_instructions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "draft_instructions_department_id_week_start_created_at_idx" ON "draft_instructions"("department_id", "week_start", "created_at");

-- CreateIndex
CREATE INDEX "draft_instructions_venue_id_idx" ON "draft_instructions"("venue_id");

-- CreateIndex
CREATE INDEX "shifts_draft_run_id_idx" ON "shifts"("draft_run_id");

-- AddForeignKey
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_draft_run_id_fkey" FOREIGN KEY ("draft_run_id") REFERENCES "draft_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE NOT VALID;

-- AddForeignKey
ALTER TABLE "draft_instructions" ADD CONSTRAINT "draft_instructions_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_instructions" ADD CONSTRAINT "draft_instructions_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
