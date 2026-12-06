-- AlterTable
ALTER TABLE "staff" ADD COLUMN     "username" TEXT,
ALTER COLUMN "email" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "staff_username_key" ON "staff"("username");


-- Every account needs something to sign in with
ALTER TABLE "staff" ADD CONSTRAINT "staff_username_or_email" CHECK ("username" IS NOT NULL OR "email" IS NOT NULL);
