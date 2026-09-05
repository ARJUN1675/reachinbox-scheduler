import express from "express";
import cors from "cors";
import morgan from "morgan";
import { config } from "./config/env";
import { initElasticsearchIndex } from "./config/elastic";
import { startEmailWorker, reconcilePendingJobsOnStartup } from "./services/queue.service";
import { warmEtherealAccount } from "./services/smtp.service";
import authRoutes from "./routes/auth.routes";
import senderRoutes from "./routes/sender.routes";
import emailRoutes from "./routes/email.routes";
import slackRoutes from "./routes/slack.routes";
import { bullBoardRouter } from "./routes/queue.routes";
import prisma from "./db/client";
import redisClient from "./config/redis";

const app = express();

// Middleware
app.use(
  cors({
    origin: "*", // allow all origins in development
    credentials: true,
  })
);
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));
app.use(morgan("dev"));

// Root check
app.get("/", (req, res) => {
  res.json({
    name: "ReachInbox Email Scheduler API",
    status: "ok",
    health: "/health",
    admin: "/admin/queues",
  });
});

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Mount routes
app.use("/api/auth", authRoutes);
app.use("/api/senders", senderRoutes);
app.use("/api/emails", emailRoutes);
app.use("/api/slack", slackRoutes);

// Mount BullMQ Live Dashboard
app.use("/admin/queues", bullBoardRouter);

// Global error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("[Express Error Handler]", err);
  res.status(err.status || 500).json({
    error: err.message || "Internal Server Error",
  });
});

// Start Server
const server = app.listen(config.port, async () => {
  console.log(`====================================================`);
  console.log(`?? ReachInbox Email Scheduler Backend is running!`);
  console.log(`?? API Server:        http://localhost:${config.port}`);
  console.log(`?? BullMQ Dashboard:  http://localhost:${config.port}/admin/queues`);
  console.log(`?? Elasticsearch:     ${config.elasticsearch.node}`);
  console.log(`====================================================`);

  try {
    // 1. Initialize Elasticsearch index mapping
    await initElasticsearchIndex();

    // 2. Pre-warm Ethereal SMTP account so first email is instant
    await warmEtherealAccount();

    // 3. Start BullMQ background worker
    startEmailWorker();

    // 4. Reconcile pending jobs on startup to guarantee zero-loss restart persistence
    await reconcilePendingJobsOnStartup();
  } catch (startupErr: any) {
    console.error("[Startup Error]", startupErr.message);
  }
});

// Graceful Shutdown
const shutdown = async () => {
  console.log("\n[Shutdown] Gracefully terminating server...");
  server.close(async () => {
    console.log("[Shutdown] HTTP server closed.");
    try {
      await prisma.$disconnect();
      redisClient.disconnect();
      console.log("[Shutdown] Database and Redis connections closed.");
      process.exit(0);
    } catch (err) {
      console.error("[Shutdown] Error during shutdown:", err);
      process.exit(1);
    }
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

export default app;
