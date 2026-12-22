BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterEnum
ALTER TYPE "shift_response" ADD VALUE 'seen' AFTER 'confirmed';

COMMIT;
