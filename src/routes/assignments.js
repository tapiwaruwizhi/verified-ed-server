
import express from "express"
import { prisma } from "../prisma.js"
import { requireAuth } from "../middleware/auth.js"


const router = express.Router()

/**
 * -----------------------------------
 * GET ASSIGNMENTS
 * -----------------------------------
 * STUDENT → only from enrolled courses
 * TEACHER → only from their courses
 */
router.get("/", requireAuth, async (req, res) => {
  const { id: userId, role } = req.user

  let assignments = []

  if (role === "STUDENT") {
    assignments = await prisma.assignment.findMany({
      where: {
        course: {
          enrollments: {
            some: {
              studentId: userId,
            },
          },
        },
      },
      orderBy: {
        dueDate: "asc",
      },
    })
  }

  if (role === "TEACHER") {
    assignments = await prisma.assignment.findMany({
      where: {
        course: {
          teacherId: userId,
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })
  }

  res.json(assignments)
})

router.post("/", requireAuth, async (req, res) => {
  if (req.user.role !== "TEACHER") {
    return res.status(403).json({ error: "Only teachers can create assignments" })
  }

  const {
    courseId,
    title,
    content,
    dueDate,
    maxGrade,
    wordTarget,
    status
  } = req.body

  const course = await prisma.course.findUnique({
    where: { id: courseId }
  })

  if (!course || course.teacherId !== req.user.id) {
    return res.status(403).json({ error: "Forbidden" })
  }

  const assignment = await prisma.assignment.create({
    data: {
      title,
      content,
      dueDate,
      maxGrade,
      wordTarget,
      status,
      courseId
    }
  })

  res.json(assignment)
})

// 

router.patch("/:id", requireAuth, async (req, res) => {
  const assignment = await prisma.assignment.findUnique({
    where: { id: req.params.id },
    include: { course: true }
  })

  if (!assignment || assignment.course.teacherId !== req.user.id) {
    return res.status(403).json({ error: "Forbidden" })
  }

  const {
    title,
    content,
    dueDate,
    maxGrade,
    wordTarget,
    status
  } = req.body

  const updated = await prisma.assignment.update({
    where: { id: req.params.id },
    data: {
      ...(title !== undefined && { title }),
      ...(content !== undefined && { content }),
      ...(dueDate !== undefined && { dueDate }),
      ...(maxGrade !== undefined && { maxGrade }),
      ...(wordTarget !== undefined && { wordTarget }),
      ...(status !== undefined && { status }),
    }
  })

  res.json(updated)
})

// 

router.delete("/:id", requireAuth, async (req, res) => {
  const assignment = await prisma.assignment.findUnique({
    where: { id: req.params.id },
    include: { course: true }
  })

  if (!assignment || assignment.course.teacherId !== req.user.id) {
    return res.status(403).json({ error: "Forbidden" })
  }

  await prisma.assignment.delete({ where: { id: req.params.id } })

  res.json({ success: true })
})

router.get("/:id", requireAuth, async (req, res) => {
  const { id: assignmentId } = req.params;
  const { id: userId, role } = req.user;

  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },

    include: {
      course: true,

      // 🔥 ALL students in course
      course: {
        include: {
          enrollments: {
            include: {
              student: {
                select: {
                  id: true,
                  email: true,
                },
              },
            },
          },
        },
      },

      // 🔥 submissions
      sessions: {
        include: {
          student: {
            select: {
              id: true,
              email: true,
            },
          },
        },
      },
    },
  });

  if (!assignment) {
    return res.status(404).json({ error: "Assignment not found" });
  }

  // 🔐 Authorization
  if (role === "TEACHER" && assignment.course.teacherId !== userId) {
    return res.status(403).json({ error: "Forbidden" });
  }

  if (role === "STUDENT") {
    const enrolled = await prisma.enrollment.findFirst({
      where: {
        studentId: userId,
        courseId: assignment.courseId,
      },
    });

    if (!enrolled) {
      return res.status(403).json({ error: "Not enrolled" });
    }
  }

  // 🔥 Build student + submission map
  const students = assignment.course.enrollments.map(e => e.student);

  const submissionsMap = {};
  assignment.sessions.forEach(s => {
    submissionsMap[s.studentId] = s;
  });

  const studentsWithStatus = students.map(student => {
    const submission = submissionsMap[student.id];

    return {
      student,
      submitted: !!submission,
      submission: submission || null,
    };
  });

  const totalStudents = students.length;
  const totalSubmitted = assignment.sessions.length;

  res.json({
    ...assignment,
    students: studentsWithStatus,

    stats: {
      totalStudents,
      submitted: totalSubmitted,
      pending: totalStudents - totalSubmitted,
    },
  });
});


export default router
