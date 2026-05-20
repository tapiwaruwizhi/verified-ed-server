import { PrismaClient } from "@prisma/client"
import bcrypt from "bcrypt"

const prisma = new PrismaClient()

/* -------------------------------------------------- */
/* UTILITIES */
/* -------------------------------------------------- */

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function generateEssay(wordTarget) {
  const paragraph = `
Technology has transformed education, communication, and economic development worldwide.
Digital tools allow instant collaboration and democratized knowledge access.
However, ethical challenges and misinformation risks require structured governance.
`

  let words = []
  while (words.length < wordTarget) {
    words.push(...paragraph.trim().split(/\s+/))
  }
  return words.slice(0, wordTarget).join(" ")
}

/* -------------------------------------------------- */
/* EVENT SIMULATION */
/* -------------------------------------------------- */

function simulateSession(finalText) {
  const words = finalText.split(" ")

  let timestamp = 0
  let pasteCount = 0
  let focusLostCount = 0

  const events = []

  for (let i = 0; i < words.length; i++) {
    // base typing delay
    timestamp += randomInt(300, 900)

    // typing event
    events.push({
      timestamp,
      type: "typing",
      delta: words[i] + " "
    })

    // short pause (thinking)
    if (Math.random() < 0.08) {
      timestamp += randomInt(3000, 12000)
    }

    // long pause (AFK / distraction)
    if (Math.random() < 0.02) {
      const idle = randomInt(60000, 300000)
      timestamp += idle

      focusLostCount++
      events.push({ timestamp, type: "focus_lost" })

      timestamp += randomInt(2000, 8000)
      events.push({ timestamp, type: "focus_return" })
    }

    // paste burst (copying chunk)
    if (Math.random() < 0.04) {
      pasteCount++

      const chunkSize = randomInt(10, 30)
      const chunk = words.slice(i, i + chunkSize).join(" ")

      timestamp += randomInt(100, 300)

      events.push({
        timestamp,
        type: "paste",
        delta: chunk
      })
    }
  }

  return {
    pasteCount,
    focusLostCount,
    netWritingTime: Math.floor(timestamp / 1000),
    events
  }
}

function calculateIntegrity(pasteCount, focusLostCount) {
  let score = 100
  score -= pasteCount * 4
  score -= focusLostCount * 2
  return Math.max(score, 50)
}

/* -------------------------------------------------- */
/* MAIN */
/* -------------------------------------------------- */

async function main() {
  console.log("Reseeding database...")

  await prisma.event.deleteMany()
  await prisma.session.deleteMany()
  await prisma.submission.deleteMany()
  await prisma.assignment.deleteMany()
  await prisma.enrollment.deleteMany()
  await prisma.course.deleteMany()
  await prisma.user.deleteMany()

  const password = await bcrypt.hash("password123", 10)

  /* ---------------- TEACHERS ---------------- */
  const teachers = await Promise.all(
    [1, 2].map((i) =>
      prisma.user.create({
        data: {
          email: `teacher${i}@test.com`,
          password,
          role: "TEACHER"
        }
      })
    )
  )

  /* ---------------- STUDENTS ---------------- */
  const students = await Promise.all(
    [1, 2, 3, 4, 5].map((i) =>
      prisma.user.create({
        data: {
          email: `student${i}@test.com`,
          password,
          role: "STUDENT"
        }
      })
    )
  )

  /* ---------------- COURSES ---------------- */
  const courses = []

  for (const teacher of teachers) {
    const course = await prisma.course.create({
      data: {
        title: `Course ${courses.length + 1}`,
        description: "Monitored academic writing course",
        teacherId: teacher.id
      }
    })
    courses.push(course)
  }

  /* ---------------- ENROLLMENTS ---------------- */
  for (const student of students) {
    for (const course of courses) {
      if (Math.random() < 0.7) {
        await prisma.enrollment.create({
          data: {
            studentId: student.id,
            courseId: course.id
          }
        })
      }
    }
  }

  /* ---------------- ASSIGNMENTS ---------------- */
  const assignments = []

  for (const course of courses) {
    for (let i = 1; i <= 3; i++) {
      const assignment = await prisma.assignment.create({
        data: {
          title: `Assignment ${i} - ${course.title}`,
          content: "Write a structured analytical essay.",
          courseId: course.id,
          dueDate: new Date(Date.now() + randomInt(-5, 7) * 86400000),
          maxGrade: 100,
          wordTarget: 1200
        }
      })

      assignments.push(assignment)
    }
  }

  /* ---------------- SESSIONS ---------------- */
  for (const student of students) {
    for (const assignment of assignments) {

      const enrolled = await prisma.enrollment.findFirst({
        where: {
          studentId: student.id,
          courseId: assignment.courseId
        }
      })

      if (!enrolled) continue

      const wordCount = randomInt(900, 1400)
      const essay = generateEssay(wordCount)

      const simulation = simulateSession(essay)

      const integrityScore = calculateIntegrity(
        simulation.pasteCount,
        simulation.focusLostCount
      )

      const statusRoll = Math.random()

      let status = "in_progress"
      let grade = null
      let feedback = null

      if (statusRoll > 0.4) status = "submitted"
      if (statusRoll > 0.7) {
        status = "reviewed"
        grade = randomInt(60, 95)
        feedback = "Well-structured argument with strong evidence."
      }

      // ⚠️ LIMIT EVENTS (important for performance)
      const limitedEvents = simulation.events.slice(0, 500)

      await prisma.session.create({
        data: {
          studentId: student.id,
          assignmentId: assignment.id,

          startTime: new Date(),
          endTime:
            status === "in_progress"
              ? null
              : new Date(Date.now() + simulation.netWritingTime * 1000),

          finalText: status === "in_progress" ? null : essay,
          wordCount: status === "in_progress" ? 0 : wordCount,

          netWritingTime: simulation.netWritingTime,
          pasteCount: simulation.pasteCount,
          focusLostCount: simulation.focusLostCount,
          integrityScore,

          grade,
          feedback,
          status,

          events: {
            create: limitedEvents.map((e) => ({
              timestamp: e.timestamp,
              type: e.type,
              delta: e.delta || null,
              snapshot: null
            }))
          }
        }
      })
    }
  }

  console.log("Database reseeded with realistic event streams.")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })