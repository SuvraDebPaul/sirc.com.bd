-- CreateEnum
CREATE TYPE "MoneyMoveKind" AS ENUM ('TRANSFER', 'OWNER_IN', 'OWNER_OUT', 'LOAN_IN', 'LOAN_OUT', 'ASSET_BOUGHT', 'ASSET_SOLD', 'ASSET_WORN', 'TAX_PAID', 'OTHER_IN');

-- AlterEnum
ALTER TYPE "ActivitySubject" ADD VALUE 'MONEY_MOVE';

-- AlterTable
ALTER TABLE "money_accounts" ADD COLUMN     "openingBalance" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "payments_received" ADD COLUMN     "taxDeducted" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN     "booksStart" DATE;

-- CreateTable
CREATE TABLE "money_moves" (
    "id" TEXT NOT NULL,
    "kind" "MoneyMoveKind" NOT NULL,
    "date" DATE NOT NULL,
    "amount" INTEGER NOT NULL,
    "charge" INTEGER NOT NULL DEFAULT 0,
    "fromId" TEXT,
    "toId" TEXT,
    "party" TEXT,
    "reference" TEXT,
    "notes" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "money_moves_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "money_moves_date_idx" ON "money_moves"("date");

-- CreateIndex
CREATE INDEX "money_moves_kind_date_idx" ON "money_moves"("kind", "date");

-- CreateIndex
CREATE INDEX "money_moves_fromId_idx" ON "money_moves"("fromId");

-- CreateIndex
CREATE INDEX "money_moves_toId_idx" ON "money_moves"("toId");

-- AddForeignKey
ALTER TABLE "money_moves" ADD CONSTRAINT "money_moves_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "money_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "money_moves" ADD CONSTRAINT "money_moves_toId_fkey" FOREIGN KEY ("toId") REFERENCES "money_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "money_moves" ADD CONSTRAINT "money_moves_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

