BEGIN;
SET LOCAL lock_timeout = '5s';

-- AlterEnum
ALTER TYPE "member_role" ADD VALUE 'manager' AFTER 'owner';

-- CreateEnum
CREATE TYPE "department_access_level" AS ENUM ('view', 'edit');

-- CreateTable
CREATE TABLE "department_access" (
    "user_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "level" "department_access_level" NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "department_access_pkey" PRIMARY KEY ("user_id","department_id")
);

-- CreateIndex
CREATE INDEX "department_access_department_id_idx" ON "department_access"("department_id");

-- AddForeignKey
ALTER TABLE "department_access" ADD CONSTRAINT "department_access_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "department_access" ADD CONSTRAINT "department_access_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
