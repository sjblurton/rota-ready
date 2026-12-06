BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "bank_holiday_area" AS ENUM ('england_and_wales', 'scotland', 'northern_ireland');

-- AlterTable
ALTER TABLE "venues" ADD COLUMN     "bank_holiday_area" "bank_holiday_area" NOT NULL DEFAULT 'england_and_wales';

-- CreateTable
CREATE TABLE "bank_holiday_copies" (
    "id" BIGINT NOT NULL DEFAULT 1,
    "bank_holidays" JSONB NOT NULL,
    "refresh_after" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "bank_holiday_copies_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "bank_holiday_copies" ADD CONSTRAINT "bank_holiday_copies_one_row" CHECK ("id" = 1);

COMMIT;
