BEGIN;
SET LOCAL lock_timeout = '5s';
-- AlterEnum
ALTER TYPE "rota_history_kind" ADD VALUE 'shifts_cleared' AFTER 'changes_discarded';
COMMIT;
