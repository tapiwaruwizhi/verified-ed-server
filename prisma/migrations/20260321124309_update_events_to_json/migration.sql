/*
  Warnings:

  - The `delta` column on the `Event` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "snapshot" JSONB,
DROP COLUMN "delta",
ADD COLUMN     "delta" JSONB;
