-- AlterEnum
ALTER TYPE "ActivitySubject" ADD VALUE 'STAFF';

-- AlterTable
ALTER TABLE "staff" ADD COLUMN     "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

