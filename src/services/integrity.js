import { prisma } from "../prisma.js"

export async function runIntegrityAnalysis(submissionId) {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: {
      session: true,
      assignment: true
    }
  })

  if (!submission) return

  const { session, content, assignmentId, studentId } = submission

  // -------------------------
  // 1. Behavior Score
  // -------------------------
  const behaviorScore = calculateBehaviorScore(session)

  // -------------------------
  // 2. Internal Plagiarism
  // -------------------------
  const others = await prisma.submission.findMany({
    where: {
      assignmentId,
      NOT: { id: submissionId }
    }
  })

  let plagiarismScore = 0

  for (const other of others) {
    const similarity = simpleSimilarity(content, other.content)
    if (similarity > plagiarismScore) {
      plagiarismScore = similarity
    }
  }

  // -------------------------
  // 3. AI Detection (simple placeholder)
  // -------------------------
  const aiScore = estimateAI(content)

  // -------------------------
  // 4. Final Score
  // -------------------------
  const overallScore =
    (1 - plagiarismScore) * 0.4 +
    (1 - aiScore) * 0.2 +
    behaviorScore * 0.4

  // -------------------------
  // 5. Store Report
  // -------------------------
  await prisma.integrityReport.create({
    data: {
      submissionId,
      plagiarismScore,
      aiScore,
      behaviorScore,
      overallScore,
      flags: buildFlags({ plagiarismScore, aiScore, behaviorScore }),
    }
  })

  // optional: update session score
  await prisma.session.update({
    where: { id: session.id },
    data: {
      integrityScore: Math.round(overallScore * 100)
    }
  })
}



function calculateBehaviorScore(session) {
  let score = 1

  if (session.pasteCount > 5) score -= 0.3
  if (session.focusLostCount > 5) score -= 0.2
  if (session.netWritingTime < 30) score -= 0.3

  return Math.max(0, score)
}

function simpleSimilarity(a, b) {
  if (!a || !b) return 0
  return a === b ? 1 : 0 // replace later with embeddings
}

function estimateAI(text) {
  if (!text) return 0
  if (text.length > 500 && text.includes("In conclusion")) return 0.7
  return 0.2
}

function buildFlags(scores) {
  const flags = []

  if (scores.plagiarismScore > 0.8) {
    flags.push("High similarity with another submission")
  }

  if (scores.aiScore > 0.7) {
    flags.push("Likely AI-generated")
  }

  if (scores.behaviorScore < 0.5) {
    flags.push("Suspicious writing behavior")
  }

  return flags
}