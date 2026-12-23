-- CreateEnum
CREATE TYPE "TodoKind" AS ENUM ('LEAD', 'ORDER', 'QUOTATION', 'INVOICE', 'BILL', 'STOCK');

-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN     "reminderDays" INTEGER NOT NULL DEFAULT 4,
ADD COLUMN     "reminderEmails" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "remindersSentOn" DATE;

-- CreateTable
CREATE TABLE "reminders" (
    "id" TEXT NOT NULL,
    "kind" "TodoKind" NOT NULL,
    "subjectId" TEXT NOT NULL,
    "remindAt" DATE NOT NULL,
    "note" TEXT,
    "staffId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reminders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reminders_remindAt_idx" ON "reminders"("remindAt");

-- CreateIndex
CREATE UNIQUE INDEX "reminders_kind_subjectId_key" ON "reminders"("kind", "subjectId");

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

