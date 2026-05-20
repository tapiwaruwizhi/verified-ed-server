-- DropIndex
DROP INDEX "Course_teacherId_title_key";

-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "code" TEXT,
ADD COLUMN     "gradeLevel" TEXT,
ADD COLUMN     "subject" TEXT;
