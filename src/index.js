import express from "express"
import cors from "cors"
import dotenv from "dotenv"

import authRoutes from "./routes/auth.js"
import courseRoutes from "./routes/courses.js"
import assignmentRoutes from "./routes/assignments.js"
import submissionRoutes from "./routes/submissions.js"
import sessionRoutes from "./routes/sessions.js"
import eventRoutes from "./routes/events.js";

dotenv.config()

const app = express()
app.use(cors())
app.use(express.json())

app.use("/api/auth", authRoutes)
app.use("/api/courses", courseRoutes)
app.use("/api/assignments", assignmentRoutes)
app.use("/api/submissions", submissionRoutes)
app.use("/api/sessions", sessionRoutes)
app.use("/api/sessions", sessionRoutes)
app.use("/api/events", eventRoutes);

const PORT = process.env.PORT || 3000
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`))
