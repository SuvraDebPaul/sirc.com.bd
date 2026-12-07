-- CreateTable
CREATE TABLE "solutions" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT,
    "summary" TEXT NOT NULL,
    "intro" JSONB NOT NULL,
    "services" TEXT[],
    "outcomes" TEXT[],
    "productCategories" TEXT[],
    "coreService" TEXT,
    "highlightCategory" TEXT,
    "highlightText" TEXT NOT NULL DEFAULT '',
    "storyPost" TEXT,
    "coverImage" TEXT,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "solutions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "solutions_slug_key" ON "solutions"("slug");

-- CreateIndex
CREATE INDEX "solutions_status_sortOrder_idx" ON "solutions"("status", "sortOrder");

