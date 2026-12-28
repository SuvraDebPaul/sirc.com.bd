-- CreateEnum
CREATE TYPE "RepairStatus" AS ENUM ('RECEIVED', 'CHECKED', 'REPAIRING', 'READY', 'RETURNED');

-- CreateEnum
CREATE TYPE "RepairOutcome" AS ENUM ('REPAIRED', 'NOT_REPAIRED');

-- AlterEnum
ALTER TYPE "ActivitySubject" ADD VALUE 'REPAIR';

-- AlterEnum
ALTER TYPE "TodoKind" ADD VALUE 'REPAIR';

-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN     "repairReceiptNote" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "warranty_certificates" ADD COLUMN     "repairJobId" TEXT;

-- CreateTable
CREATE TABLE "repair_jobs" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "status" "RepairStatus" NOT NULL DEFAULT 'RECEIVED',
    "visitId" TEXT NOT NULL,
    "customerId" TEXT,
    "name" TEXT NOT NULL,
    "company" TEXT,
    "phone" TEXT NOT NULL,
    "address" TEXT,
    "productName" TEXT NOT NULL,
    "brand" TEXT,
    "model" TEXT,
    "serial" TEXT,
    "receivedOn" DATE NOT NULL,
    "broughtBy" TEXT,
    "promisedOn" DATE,
    "problem" TEXT NOT NULL,
    "accessories" TEXT,
    "condition" TEXT,
    "engineerId" TEXT,
    "findings" TEXT,
    "free" BOOLEAN NOT NULL DEFAULT false,
    "quotationId" TEXT,
    "outcome" "RepairOutcome",
    "workDone" TEXT,
    "partsReplaced" TEXT,
    "finishedOn" DATE,
    "returnedOn" DATE,
    "returnedTo" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "repair_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "repair_jobs_number_key" ON "repair_jobs"("number");

-- CreateIndex
CREATE INDEX "repair_jobs_status_receivedOn_idx" ON "repair_jobs"("status", "receivedOn");

-- CreateIndex
CREATE INDEX "repair_jobs_visitId_idx" ON "repair_jobs"("visitId");

-- CreateIndex
CREATE INDEX "repair_jobs_customerId_idx" ON "repair_jobs"("customerId");

-- CreateIndex
CREATE INDEX "repair_jobs_quotationId_idx" ON "repair_jobs"("quotationId");

-- CreateIndex
CREATE INDEX "warranty_certificates_repairJobId_idx" ON "warranty_certificates"("repairJobId");

-- AddForeignKey
ALTER TABLE "repair_jobs" ADD CONSTRAINT "repair_jobs_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair_jobs" ADD CONSTRAINT "repair_jobs_engineerId_fkey" FOREIGN KEY ("engineerId") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair_jobs" ADD CONSTRAINT "repair_jobs_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair_jobs" ADD CONSTRAINT "repair_jobs_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranty_certificates" ADD CONSTRAINT "warranty_certificates_repairJobId_fkey" FOREIGN KEY ("repairJobId") REFERENCES "repair_jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

