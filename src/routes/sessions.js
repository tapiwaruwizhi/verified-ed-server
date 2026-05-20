import express from "express";
import { prisma } from "../prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

/**
 * ---------------------------------------------------
 * GET ALL SESSIONS (Dashboard View)
 * ---------------------------------------------------
 * Teachers:
 *   - Only sessions for their assignments
 *   - Only submitted sessions
 *
 * Students:
 *   - Only their own sessions
 */
router.get("/", requireAuth, async (req, res) => {
  const { id: userId, role } = req.user;

  let sessions = [];

  if (role === "TEACHER") {
    sessions = await prisma.session.findMany({
      where: {
      //          status: {
      //      in: ["submitted", "reviewed"],
      //  },
        assignment: {
          course: {
            teacherId: userId,
          },
        },
      },
      include: {
        student: true,
        assignment: true,
      },
      orderBy: {
        endTime: "desc",
      },
    });
  }

  if (role === "STUDENT") {
    sessions = await prisma.session.findMany({
      where: {
        studentId: userId,
      },
      include: {
        assignment: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  res.json(
    sessions.map((session) => ({
      id: session.id,
      student_name: session.student?.email?.split("@")[0] || "",
      student_email: session.student?.email || "",
      assignment_id: session.assignmentId,
      assignment_title: session.assignment?.title || "",
      end_time: session.endTime,
      word_count: session.wordCount,
      grade: session.grade,
      integrity_score: session.integrityScore,
      status: session.status,
    }))
  );
});


/**
 * -----------------------------------
 * GET MY SESSIONS (Student Only)
 * -----------------------------------
 */
router.get("/mine", requireAuth, async (req, res) => {
  if (req.user.role !== "STUDENT") {
    return res.status(403).json({ error: "Forbidden" })
  }

  const sessions = await prisma.session.findMany({
    where: {
      studentId: req.user.id,
    },
    include: {
      assignment: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  })

  res.json(sessions)
})

/**
 * ---------------------------------------------------
 * GET SINGLE SESSION (Replay Page)
 * ---------------------------------------------------
 */
router.get("/:id", requireAuth, async (req, res) => {
  const { id: userId, role } = req.user;

  const session = await prisma.session.findUnique({
    where: { id: req.params.id },
    include: {
      student: true,
      assignment: {
        include: {
          course: true,
        },
      },
      events: {
        orderBy: { timestamp: "asc" },
      },
    },
  });

  if (!session) {
    return res.status(404).json({ error: "Session not found" });
  }

  // 🔐 Authorization check
  if (
    role === "TEACHER" &&
    session.assignment.course.teacherId !== userId
  ) {
    return res.status(403).json({ error: "Forbidden" });
  }

  if (
    role === "STUDENT" &&
    session.studentId !== userId
  ) {
    return res.status(403).json({ error: "Forbidden" });
  }

  res.json({
    id: session.id,
    student_name: session.student.email.split("@")[0],
    student_email: session.student.email,
    assignment_id: session.assignmentId,
    assignment_title: session.assignment.title,
    final_text: session.finalText,
    integrity_score: session.integrityScore,
    word_count: session.wordCount,
    grade: session.grade,
    feedback: session.feedback,
    status: session.status,
    start_time: session.startTime,
    end_time: session.endTime,
    paste_count: session.pasteCount,
    focus_lost_count: session.focusLostCount,
    net_writing_time: session.netWritingTime,
    created_date: session.createdAt,
    events: session.events,
  });
});

/**
 * ---------------------------------------------------
 * CREATE SESSION (Student Starts Writing)
 * ---------------------------------------------------
 */
router.post("/", requireAuth, async (req, res) => {
  if (req.user.role !== "STUDENT") {
    return res.status(403).json({ error: "Only students can start sessions" });
  }

  const { assignmentId } = req.body;

  const session = await prisma.session.create({
    data: {
      assignmentId,
      studentId: req.user.id,
      startTime: new Date(),
      status: "in_progress",
    },
  });

  res.json(session);
});

/**
 * ---------------------------------------------------
 * UPDATE SESSION (Complete / Grade)
 * ---------------------------------------------------
 */
router.patch("/:id", requireAuth, async (req, res) => {
  const session = await prisma.session.findUnique({
    where: { id: req.params.id },
    include: {
      assignment: {
        include: {
          course: true,
        },
      },
    },
  })

  if (!session) {
    return res.status(404).json({ error: "Session not found" })
  }

  const { role, id: userId } = req.user

  // STUDENT can only update their own session
  if (role === "STUDENT" && session.studentId !== userId) {
    return res.status(403).json({ error: "Forbidden" })
  }

  // TEACHER can only grade sessions in their course
  if (
    role === "TEACHER" &&
    session.assignment.course.teacherId !== userId
  ) {
    return res.status(403).json({ error: "Forbidden" })
  }

  const updated = await prisma.session.update({
    where: { id: req.params.id },
    data: req.body,
  })

  res.json(updated)
})
/**
 * ---------------------------------------------------
 * DELETE SESSION
 * ---------------------------------------------------
 */
router.delete("/:id", requireAuth, async (req, res) => {
  await prisma.session.delete({ where: { id: req.params.id } });
  res.json({ success: true });
});

export default router;