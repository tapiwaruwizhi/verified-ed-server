/*
  Warnings:

  - You are about to drop the column `studentEmail` on the `Session` table. All the data in the column will be lost.
  - You are about to drop the column `studentName` on the `Session` table. All the data in the column will be lost.
  - Added the required column `startTime` to the `Session` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Session" DROP COLUMN "studentEmail",
DROP COLUMN "studentName",
ADD COLUMN     "feedback" TEXT,
ADD COLUMN     "finalText" TEXT,
ADD COLUMN     "focusLostCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "netWritingTime" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "pasteCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "startTime" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "endTime" DROP NOT NULL,
ALTER COLUMN "endTime" DROP DEFAULT,
ALTER COLUMN "integrityScore" SET DEFAULT 100,
ALTER COLUMN "status" SET DEFAULT 'in_progress',
ALTER COLUMN "wordCount" SET DEFAULT 0;

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "timestamp" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "delta" TEXT,
    "textSnapshot" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Event_sessionId_idx" ON "Event"("sessionId");

-- CreateIndex
CREATE INDEX "Session_studentId_idx" ON "Session"("studentId");

-- CreateIndex
CREATE INDEX "Session_assignmentId_idx" ON "Session"("assignmentId");

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
