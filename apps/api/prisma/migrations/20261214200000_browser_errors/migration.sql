BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "error_source" AS ENUM ('browser', 'api', 'staff_link');

-- CreateEnum
CREATE TYPE "error_kind" AS ENUM ('crash', 'uncaught', 'rejection', 'server_error', 'network');

-- CreateTable
CREATE TABLE "error_groups" (
    "id" UUID NOT NULL,
    "source" "error_source" NOT NULL,
    "message" TEXT NOT NULL,
    "screen" TEXT NOT NULL,
    -- squawk-ignore prefer-bigint-over-int
    "count" INTEGER NOT NULL DEFAULT 1,
    "first_seen_at" TIMESTAMPTZ NOT NULL,
    "last_seen_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "error_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "error_occurrences" (
    "id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "kind" "error_kind" NOT NULL,
    "stack" TEXT NOT NULL,
    "app_version" TEXT NOT NULL,
    "browser" TEXT NOT NULL,
    "venue_id" UUID,
    "user_id" UUID,
    "occurred_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "error_occurrences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "error_groups_last_seen_at_idx" ON "error_groups"("last_seen_at");

-- CreateIndex
CREATE UNIQUE INDEX "error_groups_source_message_screen_key" ON "error_groups"("source", "message", "screen");

-- CreateIndex
CREATE INDEX "error_occurrences_group_id_occurred_at_idx" ON "error_occurrences"("group_id", "occurred_at");

-- CreateIndex
CREATE INDEX "error_occurrences_occurred_at_idx" ON "error_occurrences"("occurred_at");

-- CreateIndex
CREATE INDEX "error_occurrences_venue_id_idx" ON "error_occurrences"("venue_id");

-- CreateIndex
CREATE INDEX "error_occurrences_user_id_idx" ON "error_occurrences"("user_id");

-- AddForeignKey
ALTER TABLE "error_occurrences" ADD CONSTRAINT "error_occurrences_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "error_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "error_occurrences" ADD CONSTRAINT "error_occurrences_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "error_occurrences" ADD CONSTRAINT "error_occurrences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
