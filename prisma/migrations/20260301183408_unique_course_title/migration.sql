/*
  Warnings:

  - A unique constraint covering the columns `[teacherId,title]` on the table `Course` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Course_teacherId_title_key" ON "Course"("teacherId", "title");
