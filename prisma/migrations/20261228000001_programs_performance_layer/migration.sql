-- CreateEnum
CREATE TYPE "ProgramStatus" AS ENUM ('DRAFT', 'OPEN', 'PAUSED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ProgramCommissionType" AS ENUM ('FLAT_PER_SALE', 'PERCENT_OF_PRODUCT');

-- CreateEnum
CREATE TYPE "ProgramVideoStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SampleRequestStatus" AS ENUM ('REQUESTED', 'SHIPPED', 'DELIVERED', 'DECLINED');

-- AlterEnum
ALTER TYPE "ConversationType" ADD VALUE 'PROGRAM';

-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "programId" TEXT;

-- AlterTable
ALTER TABLE "LedgerEntry" ADD COLUMN     "programId" TEXT;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "deadlineDays" INTEGER NOT NULL DEFAULT 7;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "programId" TEXT,
ALTER COLUMN "orderId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "PlatformSetting" ADD COLUMN     "programCommissionPercent" INTEGER NOT NULL DEFAULT 10;

-- CreateTable
CREATE TABLE "Program" (
    "id" TEXT NOT NULL,
    "brandProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "guidelines" TEXT NOT NULL,
    "niche" "Niche",
    "commissionType" "ProgramCommissionType" NOT NULL,
    "commissionValue" INTEGER NOT NULL,
    "platformCommissionPercent" INTEGER NOT NULL DEFAULT 10,
    "offersSamples" BOOLEAN NOT NULL DEFAULT false,
    "status" "ProgramStatus" NOT NULL DEFAULT 'DRAFT',
    "depositedTotal" INTEGER NOT NULL DEFAULT 0,
    "commissionsPaidTotal" INTEGER NOT NULL DEFAULT 0,
    "refundsTotal" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Program_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramProduct" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "description" TEXT,

    CONSTRAINT "ProgramProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramMember" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "creatorProfileId" TEXT NOT NULL,
    "promoCode" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgramMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramVideo" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "creatorProfileId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "videoKey" TEXT NOT NULL,
    "previewKey" TEXT,
    "thumbnailKey" TEXT,
    "status" "ProgramVideoStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "feedback" TEXT,
    "processingStatus" "ProcessingStatus" NOT NULL DEFAULT 'UPLOADED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgramVideo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramSale" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "creatorProfileId" TEXT NOT NULL,
    "productId" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "saleAmount" INTEGER NOT NULL,
    "commission" INTEGER NOT NULL,
    "platformFee" INTEGER NOT NULL,
    "creatorNet" INTEGER NOT NULL,
    "promoCode" TEXT NOT NULL,
    "note" TEXT,
    "confirmedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgramSale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SampleRequest" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "creatorProfileId" TEXT NOT NULL,
    "productId" TEXT,
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "wilayaId" INTEGER NOT NULL,
    "addressNote" TEXT NOT NULL,
    "status" "SampleRequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "trackingNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SampleRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Program_status_createdAt_idx" ON "Program"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Program_brandProfileId_status_idx" ON "Program"("brandProfileId", "status");

-- CreateIndex
CREATE INDEX "ProgramProduct_programId_idx" ON "ProgramProduct"("programId");

-- CreateIndex
CREATE UNIQUE INDEX "ProgramMember_promoCode_key" ON "ProgramMember"("promoCode");

-- CreateIndex
CREATE INDEX "ProgramMember_creatorProfileId_idx" ON "ProgramMember"("creatorProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "ProgramMember_programId_creatorProfileId_key" ON "ProgramMember"("programId", "creatorProfileId");

-- CreateIndex
CREATE INDEX "ProgramVideo_programId_status_idx" ON "ProgramVideo"("programId", "status");

-- CreateIndex
CREATE INDEX "ProgramVideo_creatorProfileId_idx" ON "ProgramVideo"("creatorProfileId");

-- CreateIndex
CREATE INDEX "ProgramVideo_processingStatus_idx" ON "ProgramVideo"("processingStatus");

-- CreateIndex
CREATE UNIQUE INDEX "ProgramVideo_programId_creatorProfileId_version_key" ON "ProgramVideo"("programId", "creatorProfileId", "version");

-- CreateIndex
CREATE INDEX "ProgramSale_programId_createdAt_idx" ON "ProgramSale"("programId", "createdAt");

-- CreateIndex
CREATE INDEX "ProgramSale_creatorProfileId_createdAt_idx" ON "ProgramSale"("creatorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "SampleRequest_programId_status_idx" ON "SampleRequest"("programId", "status");

-- CreateIndex
CREATE INDEX "SampleRequest_creatorProfileId_idx" ON "SampleRequest"("creatorProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_programId_key" ON "Conversation"("programId");

-- CreateIndex
CREATE INDEX "LedgerEntry_programId_idx" ON "LedgerEntry"("programId");

-- CreateIndex
CREATE INDEX "Payment_programId_status_idx" ON "Payment"("programId", "status");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Program" ADD CONSTRAINT "Program_brandProfileId_fkey" FOREIGN KEY ("brandProfileId") REFERENCES "BrandProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramProduct" ADD CONSTRAINT "ProgramProduct_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramMember" ADD CONSTRAINT "ProgramMember_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramMember" ADD CONSTRAINT "ProgramMember_creatorProfileId_fkey" FOREIGN KEY ("creatorProfileId") REFERENCES "CreatorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramVideo" ADD CONSTRAINT "ProgramVideo_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramVideo" ADD CONSTRAINT "ProgramVideo_creatorProfileId_fkey" FOREIGN KEY ("creatorProfileId") REFERENCES "CreatorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramSale" ADD CONSTRAINT "ProgramSale_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramSale" ADD CONSTRAINT "ProgramSale_creatorProfileId_fkey" FOREIGN KEY ("creatorProfileId") REFERENCES "CreatorProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramSale" ADD CONSTRAINT "ProgramSale_productId_fkey" FOREIGN KEY ("productId") REFERENCES "ProgramProduct"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramSale" ADD CONSTRAINT "ProgramSale_confirmedByUserId_fkey" FOREIGN KEY ("confirmedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SampleRequest" ADD CONSTRAINT "SampleRequest_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SampleRequest" ADD CONSTRAINT "SampleRequest_creatorProfileId_fkey" FOREIGN KEY ("creatorProfileId") REFERENCES "CreatorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SampleRequest" ADD CONSTRAINT "SampleRequest_productId_fkey" FOREIGN KEY ("productId") REFERENCES "ProgramProduct"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SampleRequest" ADD CONSTRAINT "SampleRequest_wilayaId_fkey" FOREIGN KEY ("wilayaId") REFERENCES "Wilaya"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

