-- AlterTable
ALTER TABLE "Assignment" ADD COLUMN     "dueDate" TIMESTAMP(3),
ADD COLUMN     "maxGrade" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "wordTarget" INTEGER;
