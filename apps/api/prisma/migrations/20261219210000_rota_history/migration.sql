BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "rota_history_kind" AS ENUM ('shift_added', 'shift_edited', 'shift_deleted', 'shift_drafted', 'row_added', 'row_removed', 'copied_last_week', 'published', 'updates_sent');

-- CreateTable
CREATE TABLE "rota_history" (
    "id" UUID NOT NULL,
    "venue_id" UUID NOT NULL,
    "rota_id" UUID NOT NULL,
    "user_id" UUID,
    "kind" "rota_history_kind" NOT NULL,
    "shift_id" UUID,
    "staff_member_id" UUID,
    "before" JSONB,
    "after" JSONB,
    "occurred_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "rota_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rota_history_occurred_at_idx" ON "rota_history"("occurred_at");

-- CreateIndex
CREATE INDEX "rota_history_rota_id_occurred_at_idx" ON "rota_history"("rota_id", "occurred_at");

-- CreateIndex
CREATE INDEX "rota_history_venue_id_idx" ON "rota_history"("venue_id");

-- CreateIndex
CREATE INDEX "rota_history_user_id_idx" ON "rota_history"("user_id");

-- AddForeignKey
ALTER TABLE "rota_history" ADD CONSTRAINT "rota_history_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_history" ADD CONSTRAINT "rota_history_rota_id_fkey" FOREIGN KEY ("rota_id") REFERENCES "rotas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rota_history" ADD CONSTRAINT "rota_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
