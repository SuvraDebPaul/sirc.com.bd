-- AlterTable
ALTER TABLE "staff" ADD COLUMN     "avatarUrl" TEXT,
ADD COLUMN     "department" TEXT,
ADD COLUMN     "officePhone" TEXT,
ADD COLUMN     "signOnDocuments" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "signatureUrl" TEXT,
ADD COLUMN     "workEmail" TEXT;

