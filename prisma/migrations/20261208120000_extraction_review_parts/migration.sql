-- AlterTable
ALTER TABLE "fact_definitions" ADD COLUMN "group" TEXT;

-- AlterTable
ALTER TABLE "extracted_facts" ADD COLUMN "box" JSONB;
