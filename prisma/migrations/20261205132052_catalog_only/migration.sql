-- DropForeignKey
ALTER TABLE "media" DROP CONSTRAINT "media_uploadedById_fkey";

-- DropForeignKey
ALTER TABLE "pages" DROP CONSTRAINT "pages_ogImageId_fkey";

-- DropForeignKey
ALTER TABLE "pages" DROP CONSTRAINT "pages_updatedById_fkey";

-- DropForeignKey
ALTER TABLE "posts" DROP CONSTRAINT "posts_authorId_fkey";

-- DropForeignKey
ALTER TABLE "posts" DROP CONSTRAINT "posts_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "posts" DROP CONSTRAINT "posts_coverImageId_fkey";

-- DropForeignKey
ALTER TABLE "product_images" DROP CONSTRAINT "product_images_mediaId_fkey";

-- DropForeignKey
ALTER TABLE "products" DROP CONSTRAINT "products_brandId_fkey";

-- DropForeignKey
ALTER TABLE "revisions" DROP CONSTRAINT "revisions_createdById_fkey";

-- AlterTable
ALTER TABLE "product_images" DROP COLUMN "mediaId";

-- AlterTable
ALTER TABLE "products" DROP COLUMN "seoDescription",
DROP COLUMN "seoTitle",
ALTER COLUMN "description" SET DATA TYPE TEXT;

-- DropTable
DROP TABLE "Brand";

-- DropTable
DROP TABLE "media";

-- DropTable
DROP TABLE "pages";

-- DropTable
DROP TABLE "post_categories";

-- DropTable
DROP TABLE "posts";

-- DropTable
DROP TABLE "revisions";

-- DropTable
DROP TABLE "staff_users";

-- DropEnum
DROP TYPE "ContentStatus";

-- DropEnum
DROP TYPE "RevisionEntity";

-- DropEnum
DROP TYPE "StaffRole";

-- CreateTable
CREATE TABLE "brands" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "logoUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "brands_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "brands_name_key" ON "brands"("name");

-- CreateIndex
CREATE UNIQUE INDEX "brands_slug_key" ON "brands"("slug");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE SET NULL ON UPDATE CASCADE;
