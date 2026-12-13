BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterEnum
ALTER TYPE "draft_outcome" ADD VALUE 'stopped_early' AFTER 'stopped';

-- AlterTable
ALTER TABLE "draft_runs" ADD COLUMN     "retry_of_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "draft_runs_retry_of_id_key" ON "draft_runs"("retry_of_id");

-- AddForeignKey
ALTER TABLE "draft_runs" ADD CONSTRAINT "draft_runs_retry_of_id_fkey" FOREIGN KEY ("retry_of_id") REFERENCES "draft_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE NOT VALID;

COMMIT;
