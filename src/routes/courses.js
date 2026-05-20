import express from "express";
import { prisma } from "../prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

/**
 * -----------------------------------
 * GET COURSES
 * -----------------------------------
 * STUDENT → only enrolled courses
 * TEACHER → only their courses
 */
router.get("/", requireAuth, async (req, res) => {
  const { id: userId, role } = req.user;

  let courses = [];

  if (role === "STUDENT") {
    courses = await prisma.course.findMany({
      where: {
        enrollments: {
          some: {
            studentId: userId,
          },
        },
      },
      include: {
        assignments: true, // ✅ include assignments
      },
    });
  }

  if (role === "TEACHER") {
    courses = await prisma.course.findMany({
      where: {
        teacherId: userId,
      },
      include: {
        assignments: true, // ✅ include assignments
        enrollments: true,
        
      },
    });
  }

  res.json(courses);
});

router.post("/", requireAuth, async (req, res) => {
  if (req.user.role !== "TEACHER") {
    return res.status(403).json({ error: "Only teachers can create courses" });
  }

  const item = await prisma.course.create({
    data: {
      ...req.body,
      teacherId: req.user.id,
    },
  });

  res.json(item);
});

router.get("/:id", requireAuth, async (req, res) => {
  const { id: courseId } = req.params;
  const { id: userId, role } = req.user;

  const course = await prisma.course.findUnique({
    where: { id: courseId },

    include: {
      teacher: {
        select: {
          id: true,
          email: true,
        },
      },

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

      assignments: {
        include: {
          sessions: {
            select: {
              id: true,
              studentId: true,
              grade: true,
              status: true,
              createdAt: true,
            },
          },
          submissions: true, // optional (if needed separately)
        },
        orderBy: {
          createdAt: "desc",
        },
      },
    },
  });

  if (!course) {
    return res.status(404).json({ error: "Course not found" });
  }

  // 🔐 Authorization
  if (role === "TEACHER" && course.teacherId !== userId) {
    return res.status(403).json({ error: "Forbidden" });
  }

  if (role === "STUDENT") {
    const enrolled = await prisma.enrollment.findFirst({
      where: {
        studentId: userId,
        courseId,
      },
    });

    if (!enrolled) {
      return res.status(403).json({ error: "Not enrolled" });
    }
  }

  // 🔥 ADD COMPUTED STATS
  const totalStudents = course.enrollments.length;
  const totalAssignments = course.assignments.length;

  const assignmentsWithStats = course.assignments.map((a) => {
    const submissions = a.sessions.length;

    return {
      ...a,
      stats: {
        submissions,
        pending: totalStudents - submissions,
      },
    };
  });

  res.json({
    ...course,
    stats: {
      totalStudents,
      totalAssignments,
    },
    assignments: assignmentsWithStats,
  });
});

router.delete("/:id", requireAuth, async (req, res) => {
  const course = await prisma.course.findUnique({
    where: { id: req.params.id },
  });

  if (!course || course.teacherId !== req.user.id) {
    return res.status(403).json({ error: "Forbidden" });
  }

  await prisma.course.delete({ where: { id: req.params.id } });
  res.json({ success: true });
});

router.post("/:id/join", requireAuth, async (req, res) => {
  const { id: courseId } = req.params;
  const userId = req.user.id;

  if (req.user.role !== "STUDENT") {
    return res.status(403).json({ error: "Only students can join courses" });
  }

  // prevent duplicate enrollment
  const existing = await prisma.enrollment.findUnique({
    where: {
      studentId_courseId: {
        studentId: userId,
        courseId,
      },
    },
  });

  if (existing) {
    return res.status(400).json({ error: "Already enrolled" });
  }

  const enrollment = await prisma.enrollment.create({
    data: {
      studentId: userId,
      courseId,
    },
  });

  res.json(enrollment);
});

router.patch("/:id", requireAuth, async (req, res) => {
  const course = await prisma.course.findUnique({
    where: { id: req.params.id },
  });

  if (!course || course.teacherId !== req.user.id) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const { title, code, subject, gradeLevel, description, color, status } =
    req.body;

  const updated = await prisma.course.update({
    where: { id: req.params.id },
    data: {
      ...(title !== undefined && { title }),
      ...(code !== undefined && { code }),
      ...(subject !== undefined && { subject }),
      ...(gradeLevel !== undefined && { gradeLevel }),
      ...(description !== undefined && { description }),
      ...(color !== undefined && { color }),
      ...(status !== undefined && { status }),
    },
  });

  res.json(updated);
});

router.post("/:courseId/assignments", requireAuth, async (req, res) => {
  if (req.user.role !== "TEACHER") {
    return res
      .status(403)
      .json({ error: "Only teachers can create assignments" });
  }

  const course = await prisma.course.findUnique({
    where: { id: req.params.courseId },
  });

  if (!course || course.teacherId !== req.user.id) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const assignment = await prisma.assignment.create({
    data: {
      ...req.body,
      courseId: course.id,
    },
  });

  res.json(assignment);
});

// GET /courses/:id/assignments
router.get("/:id/assignments", requireAuth, async (req, res) => {
  const { id: courseId } = req.params;
  const { id: userId, role } = req.user;

  const course = await prisma.course.findUnique({
    where: { id: courseId },
  });

  if (!course) {
    return res.status(404).json({ error: "Course not found" });
  }

  // 🔐 Authorization
  if (role === "TEACHER" && course.teacherId !== userId) {
    return res.status(403).json({ error: "Forbidden" });
  }

  if (role === "STUDENT") {
    const enrolled = await prisma.enrollment.findFirst({
      where: {
        studentId: userId,
        courseId,
      },
    });

    if (!enrolled) {
      return res.status(403).json({ error: "Not enrolled" });
    }
  }

  const assignments = await prisma.assignment.findMany({
    where: {
      courseId,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  res.json(assignments);
});

router.get("/discover", requireAuth, async (req, res) => {
  if (req.user.role !== "STUDENT") {
    return res.status(403).json({ error: "Forbidden" });
  }

  // const courses = await prisma.course.findMany({
  //   where: {
  //     enrollments: {
  //       none: {
  //         studentId: req.user.id,
  //       },
  //     },
  //     status: "active",
  //   },
  //   include: {
  //     assignments: true,
  //   },
  // });

  const allCourses = await prisma.course.findMany({
    include: { enrollments: true },
  });

  res.json(allCourses);
});

export default router;
