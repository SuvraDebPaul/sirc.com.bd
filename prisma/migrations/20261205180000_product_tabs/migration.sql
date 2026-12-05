-- AlterTable
ALTER TABLE "products" ADD COLUMN     "accessories" TEXT[],
ADD COLUMN     "documents" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "features" TEXT[];
