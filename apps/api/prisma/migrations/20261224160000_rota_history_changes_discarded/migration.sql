BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterEnum
ALTER TYPE "rota_history_kind" ADD VALUE 'changes_discarded' AFTER 'updates_sent';

COMMIT;
