import express from "express";
import { prisma } from "../prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
  const userId = req.user.id;
  const role = req.user.role;

  let submissions = [];

  if (role === "TEACHER") {
    submissions = await prisma.submission.findMany({
      where: {
        assignment: {
          course: {
            teacherId: userId,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        student: true,
        assignment: {
          include: {
            course: true,
          },
        },
      },
    });
  } else if (role === "STUDENT") {
    submissions = await prisma.submission.findMany({
      where: {
        studentId: userId,
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        student: true,
        assignment: true,
      },
    });
  }

  // Keep only latest submission per student per assignment
  const latestMap = new Map();

  for (const sub of submissions) {
    const key = `${sub.studentId}-${sub.assignmentId}`;
    if (!latestMap.has(key)) {
      latestMap.set(key, sub);
    }
  }

  const latestSubmissions = Array.from(latestMap.values());

  res.json(
    latestSubmissions.map((s) => ({
      id: s.id,
      student_name: s.student.email.split("@")[0],
      student_email: s.student.email,
      assignment_id: s.assignmentId,
      assignment_title: s.assignment.title,
      submitted_at: s.createdAt,
      word_count: s.content.length,
      grade: s.grade ?? null,
      status: "submitted",
    }))
  );
});

router.post("/", requireAuth, async (req, res) => {
  const item = await prisma.submission.create({ data: req.body });
  res.json(item);
});

router.patch("/:id", requireAuth, async (req, res) => {
  const item = await prisma.submission.update({
    where: { id: req.params.id },
    data: req.body,
  });
  res.json(item);
});

router.delete("/:id", requireAuth, async (req, res) => {
  await prisma.submission.delete({ where: { id: req.params.id } });
  res.json({ success: true });
});

router.post("/:id/submit", requireAuth, async (req, res) => {
  const { id: assignmentId } = req.params
  const { sessionId } = req.body
  const userId = req.user.id

  // 1. Get session
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { assignment: true }
  })

  if (!session || session.studentId !== userId) {
    return res.status(403).json({ error: "Invalid session" })
  }

  if (session.assignmentId !== assignmentId) {
    return res.status(400).json({ error: "Session mismatch" })
  }

  // 2. Finalize session
  const updatedSession = await prisma.session.update({
    where: { id: sessionId },
    data: {
      endTime: new Date(),
      status: "submitted",
    }
  })

  // 3. Create submission
  const submission = await prisma.submission.create({
    data: {
      content: updatedSession.finalText || "",
      studentId: userId,
      assignmentId,
      sessionId: sessionId
    }
  })

  // 4. 🔥 Trigger AI integrity (async)
  runIntegrityAnalysis(submission.id).catch(console.error)

  res.json({
    success: true,
    submissionId: submission.id
  })
})


////
export default router;
