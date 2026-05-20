import express from "express";
import { prisma } from "../prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
  const { sessionId } = req.query;

  const events = await prisma.event.findMany({
    where: { sessionId },
    orderBy: { timestamp: "asc" },
  });

  res.json(events);
});


router.post("/", requireAuth, async (req, res) => {
  const { sessionId, timestamp, type, delta, snapshot } = req.body;

  const event = await prisma.event.create({
    data: {
      sessionId,
      timestamp,
      type,
      delta,
      snapshot
    }
  });

  res.json(event);
});

router.post("/bulk", requireAuth, async (req, res) => {
  const { events } = req.body

  await prisma.event.createMany({
   data: events.map(e => ({
    sessionId: e.sessionId,
    timestamp: e.timestamp,
    type: e.type,
    delta:  e.delta || null, 
    snapshot: e.snapshot || null,
  }))
  })

  res.json({ success: true })
})

// 
router.patch("/:id/complete", requireAuth, async (req, res) => {
  const { finalText, metrics } = req.body;

  const updated = await prisma.session.update({
    where: { id: req.params.id },
    data: {
      endTime: new Date(),
      finalText,
      wordCount: metrics.wordCount,
      netWritingTime: metrics.netWritingTime,
      pasteCount: metrics.pasteCount,
      focusLostCount: metrics.focusLostCount,
      integrityScore: metrics.integrityScore,
      status: "submitted"
    }
  });

  res.json(updated);
});

router.get("/:id", requireAuth, async (req, res) => {
  const session = await prisma.session.findUnique({
    where: { id: req.params.id },
    include: {
      student: true,
      assignment: true,
      events: {
        orderBy: { timestamp: "asc" }
      }
    }
  });

  res.json(session);
});


export default router;