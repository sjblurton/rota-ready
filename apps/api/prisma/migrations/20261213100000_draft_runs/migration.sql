BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "draft_outcome" AS ENUM ('done', 'stopped', 'failed');

-- AlterTable
ALTER TABLE "shifts" ADD COLUMN     "draft_run_id" UUID;

-- CreateTable
CREATE TABLE "draft_runs" (
    "id" UUID NOT NULL,
    "venue_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "week_start" DATE NOT NULL,
    "started_at" TIMESTAMPTZ NOT NULL,
    "model" TEXT NOT NULL,
    -- squawk-ignore prefer-bigint-over-int
    "shifts_added" INTEGER NOT NULL DEFAULT 0,
    -- squawk-ignore prefer-bigint-over-int
    "shifts_skipped" INTEGER NOT NULL DEFAULT 0,
    -- squawk-ignore prefer-bigint-over-int
    "input_tokens" INTEGER NOT NULL DEFAULT 0,
    -- squawk-ignore prefer-bigint-over-int
    "output_tokens" INTEGER NOT NULL DEFAULT 0,
    -- squawk-ignore prefer-bigint-over-int
    "cache_read_tokens" INTEGER NOT NULL DEFAULT 0,
    -- squawk-ignore prefer-bigint-over-int
    "cache_write_tokens" INTEGER NOT NULL DEFAULT 0,
    "outcome" "draft_outcome",

    CONSTRAINT "draft_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "draft_runs_venue_id_started_at_idx" ON "draft_runs"("venue_id", "started_at");

-- CreateIndex
CREATE INDEX "draft_runs_department_id_week_start_idx" ON "draft_runs"("department_id", "week_start");

-- CreateIndex
CREATE INDEX "draft_runs_user_id_idx" ON "draft_runs"("user_id");

-- CreateIndex
CREATE INDEX "shifts_draft_run_id_idx" ON "shifts"("draft_run_id");

-- AddForeignKey
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_draft_run_id_fkey" FOREIGN KEY ("draft_run_id") REFERENCES "draft_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE NOT VALID;

-- AddForeignKey
ALTER TABLE "draft_runs" ADD CONSTRAINT "draft_runs_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_runs" ADD CONSTRAINT "draft_runs_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "draft_runs" ADD CONSTRAINT "draft_runs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
