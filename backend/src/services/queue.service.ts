import { Queue, Worker, Job } from "bullmq";
import { config } from "../config/env";
import redisClient from "../config/redis";
import prisma from "../db/client";
import { sendEmailViaSmtp } from "./smtp.service";
import { indexEmailDocument } from "./elastic.service";
import { sendSlackRateLimitAlert } from "./slack.service";

export const QUEUE_NAME = "email-scheduler-queue";

export interface EmailJobData {
  emailJobId: string;
  senderEmail: string;
  recipientEmail: string;
  subject: string;
  userId: string;
  attempt?: number;
}

// Initialize BullMQ Queue
export const emailQueue = new Queue<EmailJobData>(QUEUE_NAME, {
  connection: redisClient,
  defaultJobOptions: {
    removeOnComplete: { count: 1000 },
    removeOnFail: { count: 1000 },
  },
});

function getHourWindowKey(senderEmail: string, date = new Date()): string {
  const pad = (n: number) => (n < 10 ? "0" + n : n);
  const year = date.getUTCFullYear();
  const month = pad(date.getUTCMonth() + 1);
  const day = pad(date.getUTCDate());
  const hour = pad(date.getUTCHours());
  return `ratelimit:${senderEmail}:${year}-${month}-${day}-${hour}`;
}

function getNextHourDelay(): { delayMs: number; nextHourDate: Date } {
  const now = new Date();
  const nextHourDate = new Date(now);
  nextHourDate.setUTCHours(nextHourDate.getUTCHours() + 1, 0, 5, 0); // 5 seconds past next UTC hour
  const delayMs = Math.max(5000, nextHourDate.getTime() - now.getTime());
  return { delayMs, nextHourDate };
}

// Process job worker function
export async function processEmailJob(job: Job<EmailJobData>) {
  const { emailJobId } = job.data;
  console.log(`[Worker] Processing job ${job.id} for EmailJob: ${emailJobId}`);

  // Fetch job from DB
  const emailRecord = await prisma.emailJob.findUnique({
    where: { id: emailJobId },
    include: { user: true },
  });

  if (!emailRecord) {
    console.warn(`[Worker] EmailJob ${emailJobId} not found in database. Skipping.`);
    return { status: "NOT_FOUND" };
  }

  // Idempotency: Do not send if already sent or cancelled
  if (emailRecord.status === "SENT") {
    console.log(`[Worker] EmailJob ${emailJobId} already sent. Skipping for idempotency.`);
    return { status: "ALREADY_SENT", sentAt: emailRecord.sentAt };
  }

  if (emailRecord.status === "CANCELLED") {
    console.log(`[Worker] EmailJob ${emailJobId} is cancelled. Skipping.`);
    return { status: "CANCELLED" };
  }

  const senderEmail = emailRecord.senderEmail;
  const effectiveHourlyLimit = emailRecord.hourlyLimit || config.maxEmailsPerHourPerSender;
  const minDelaySeconds = Math.max(config.minDelayBetweenEmailsSeconds, emailRecord.delayBetweenSeconds || 0);

  // 1. Minimum Delay Throttling Check per sender
  const lastSentKey = `last_sent:${senderEmail}`;
  const lastSentStr = await redisClient.get(lastSentKey);
  const now = Date.now();

  if (lastSentStr) {
    const lastSentTime = parseInt(lastSentStr, 10);
    const elapsedMs = now - lastSentTime;
    const requiredDelayMs = minDelaySeconds * 1000;

    if (elapsedMs < requiredDelayMs) {
      const waitMs = requiredDelayMs - elapsedMs;
      console.log(`[Worker] Throttling for sender ${senderEmail}. Waiting ${waitMs}ms before sending.`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }

  // 2. Hourly Rate Limiting Check
  const hourKey = getHourWindowKey(senderEmail);
  const currentCount = await redisClient.incr(hourKey);
  if (currentCount === 1) {
    await redisClient.expire(hourKey, 7200); // 2-hour TTL
  }

  if (currentCount > effectiveHourlyLimit) {
    console.warn(
      `[Worker] ?? Hourly rate limit reached for sender ${senderEmail} (${currentCount}/${effectiveHourlyLimit}). Rescheduling into next hour window.`
    );

    const { delayMs, nextHourDate } = getNextHourDelay();

    // Reschedule in DB
    const updated = await prisma.emailJob.update({
      where: { id: emailJobId },
      data: {
        status: "SCHEDULED",
        scheduledFor: nextHourDate,
        rescheduledCount: { increment: 1 },
      },
    });

    // Record rate limit log in DB
    const hourWindowStr = hourKey.replace(`ratelimit:${senderEmail}:`, "");
    await prisma.rateLimitLog.create({
      data: {
        senderEmail,
        hourWindow: hourWindowStr,
        count: currentCount,
        limit: effectiveHourlyLimit,
        notifiedSlack: true,
      },
    });

    // Add delayed job to BullMQ for the next window
    const newBullJobId = `${emailJobId}-reschedule-${Date.now()}`;
    await emailQueue.add(
      "send-email",
      {
        emailJobId,
        senderEmail,
        recipientEmail: emailRecord.recipientEmail,
        subject: emailRecord.subject,
        userId: emailRecord.userId,
        attempt: (job.data.attempt || 0) + 1,
      },
      {
        delay: delayMs,
        jobId: newBullJobId,
      }
    );

    // Update Elasticsearch
    await indexEmailDocument(updated);

    // Trigger live Slack alert!
    await sendSlackRateLimitAlert({
      userId: emailRecord.userId,
      senderEmail,
      hourlyLimit: effectiveHourlyLimit,
      currentCount,
      rescheduledTo: nextHourDate,
      jobId: emailJobId,
      recipientEmail: emailRecord.recipientEmail,
    });

    return {
      status: "RATE_LIMITED_RESCHEDULED",
      rescheduledTo: nextHourDate,
      count: currentCount,
      limit: effectiveHourlyLimit,
    };
  }

  // 3. Mark as PROCESSING in DB
  await prisma.emailJob.update({
    where: { id: emailJobId },
    data: { status: "PROCESSING" },
  });

  try {
    // 4. Send email via Ethereal SMTP
    const sendResult = await sendEmailViaSmtp({
      senderEmail: emailRecord.senderEmail,
      senderName: emailRecord.senderName,
      recipientEmail: emailRecord.recipientEmail,
      recipientName: emailRecord.recipientName,
      subject: emailRecord.subject,
      body: emailRecord.body,
    });

    const sentAt = new Date();

    // 5. Update last sent timestamp in Redis for minimum delay pacing
    await redisClient.set(lastSentKey, Date.now().toString(), "EX", 3600);

    // 6. Mark as SENT in DB
    const completedRecord = await prisma.emailJob.update({
      where: { id: emailJobId },
      data: {
        status: "SENT",
        sentAt,
        etherealPreviewUrl: sendResult.previewUrl,
        etherealMessageId: sendResult.messageId,
      },
    });

    // 7. Update Elasticsearch
    await indexEmailDocument(completedRecord);

    console.log(`[Worker] ? Successfully sent EmailJob ${emailJobId}! Preview: ${sendResult.previewUrl}`);
    return {
      status: "SENT",
      sentAt,
      previewUrl: sendResult.previewUrl,
      messageId: sendResult.messageId,
    };
  } catch (error: any) {
    console.error(`[Worker] ? Failed to send EmailJob ${emailJobId}:`, error.message);

    const failedRecord = await prisma.emailJob.update({
      where: { id: emailJobId },
      data: {
        status: "FAILED",
        errorMessage: error.message || "Failed to send email",
        retryCount: { increment: 1 },
      },
    });

    await indexEmailDocument(failedRecord);
    throw error;
  }
}

// Worker instance
export let emailWorker: Worker<EmailJobData>;

export function startEmailWorker() {
  if (emailWorker) return emailWorker;

  console.log(`[Worker] Starting email worker with concurrency: ${config.workerConcurrency}`);

  emailWorker = new Worker<EmailJobData>(QUEUE_NAME, processEmailJob, {
    connection: redisClient,
    concurrency: config.workerConcurrency,
  });

  emailWorker.on("completed", (job) => {
    console.log(`[Worker] Job ${job.id} completed successfully.`);
  });

  emailWorker.on("failed", (job, err) => {
    console.error(`[Worker] Job ${job?.id} failed: ${err.message}`);
  });

  return emailWorker;
}

// Restart reconciliation service
export async function reconcilePendingJobsOnStartup() {
  console.log("[Reconciler] Checking database for pending scheduled jobs to ensure queue sync...");
  try {
    const scheduledJobs = await prisma.emailJob.findMany({
      where: {
        status: { in: ["SCHEDULED", "PROCESSING"] },
      },
    });

    let reconciledCount = 0;
    const now = Date.now();

    for (const job of scheduledJobs) {
      // Check if job already exists in BullMQ
      const existingJob = await emailQueue.getJob(job.id);
      if (!existingJob) {
        const scheduledTime = new Date(job.scheduledFor).getTime();
        const delay = Math.max(0, scheduledTime - now);

        await emailQueue.add(
          "send-email",
          {
            emailJobId: job.id,
            senderEmail: job.senderEmail,
            recipientEmail: job.recipientEmail,
            subject: job.subject,
            userId: job.userId,
          },
          {
            delay,
            jobId: job.id,
          }
        );
        reconciledCount++;
      }
    }

    console.log(`[Reconciler] Reconciled ${reconciledCount} jobs into BullMQ.`);
  } catch (err: any) {
    console.error("[Reconciler] Error reconciling pending jobs:", err.message);
  }
}
