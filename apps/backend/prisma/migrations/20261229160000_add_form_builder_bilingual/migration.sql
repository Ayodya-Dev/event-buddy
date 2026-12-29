-- CreateEnum
CREATE TYPE "FormFieldType" AS ENUM ('SHORT_TEXT', 'LONG_TEXT', 'NUMBER', 'SELECT', 'RADIO', 'CHECKBOX', 'DATE', 'FILE');

-- AlterTable
ALTER TABLE "Registration" ADD COLUMN "customAnswers" JSONB;

-- CreateTable
CREATE TABLE "CeremonyFormField" (
    "id" TEXT NOT NULL,
    "ceremonyId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "labelSi" TEXT,
    "helpText" TEXT,
    "helpTextSi" TEXT,
    "type" "FormFieldType" NOT NULL DEFAULT 'SHORT_TEXT',
    "options" JSONB,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CeremonyFormField_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CeremonyFormField_ceremonyId_key_key" ON "CeremonyFormField"("ceremonyId", "key");

-- CreateIndex
CREATE INDEX "CeremonyFormField_ceremonyId_isActive_sortOrder_idx" ON "CeremonyFormField"("ceremonyId", "isActive", "sortOrder");

-- AddForeignKey
ALTER TABLE "CeremonyFormField" ADD CONSTRAINT "CeremonyFormField_ceremonyId_fkey" FOREIGN KEY ("ceremonyId") REFERENCES "Ceremony"("id") ON DELETE CASCADE ON UPDATE CASCADE;
