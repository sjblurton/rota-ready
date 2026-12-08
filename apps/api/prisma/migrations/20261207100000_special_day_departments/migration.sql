BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateTable
CREATE TABLE "special_day_departments" (
    "id" UUID NOT NULL,
    "special_day_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "usual_hours" BOOLEAN NOT NULL,

    CONSTRAINT "special_day_departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "special_day_department_periods" (
    "id" UUID NOT NULL,
    "special_day_department_id" UUID NOT NULL,
    "opens_at" TIME(0) NOT NULL,
    "closes_at" TIME(0) NOT NULL,

    CONSTRAINT "special_day_department_periods_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "special_day_departments_department_id_idx" ON "special_day_departments"("department_id");

-- CreateIndex
CREATE UNIQUE INDEX "special_day_departments_special_day_id_department_id_key" ON "special_day_departments"("special_day_id", "department_id");

-- CreateIndex
CREATE INDEX "special_day_department_periods_special_day_department_id_idx" ON "special_day_department_periods"("special_day_department_id");

-- AddForeignKey
ALTER TABLE "special_day_departments" ADD CONSTRAINT "special_day_departments_special_day_id_fkey" FOREIGN KEY ("special_day_id") REFERENCES "special_days"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "special_day_departments" ADD CONSTRAINT "special_day_departments_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "special_day_department_periods" ADD CONSTRAINT "special_day_department_periods_special_day_department_id_fkey" FOREIGN KEY ("special_day_department_id") REFERENCES "special_day_departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
