import prisma from "../db/client";
import { emailQueue } from "./queue.service";
import { indexEmailDocument } from "./elastic.service";

export interface ScheduleEmailPayload {
  userId: string;
  senderEmail: string;
  senderName?: string;
  recipientEmail: string;
  recipientName?: string;
  subject: string;
  body: string;
  scheduledFor?: string | Date;
  delayBetweenSeconds?: number;
  hourlyLimit?: number;
  batchId?: string;
}

export interface ScheduleBatchPayload {
  userId: string;
  senderEmail: string;
  senderName?: string;
  recipients: Array<{ email: string; name?: string }>;
  subject: string;
  body: string;
  startTime?: string | Date;
  delayBetweenSeconds?: number;
  hourlyLimit?: number;
}

export async function scheduleEmail(payload: ScheduleEmailPayload) {
  const {
    userId,
    senderEmail,
    senderName,
    recipientEmail,
    recipientName,
    subject,
    body,
    scheduledFor = new Date(),
    delayBetweenSeconds = 2,
    hourlyLimit = 100,
    batchId,
  } = payload;

  const scheduledDate = new Date(scheduledFor);
  const now = Date.now();
  const delayMs = Math.max(0, scheduledDate.getTime() - now);

  // 1. Create DB record
  const emailJob = await prisma.emailJob.create({
    data: {
      userId,
      senderEmail,
      senderName,
      recipientEmail,
      recipientName,
      subject,
      body,
      status: "SCHEDULED",
      scheduledFor: scheduledDate,
      delayBetweenSeconds,
      hourlyLimit,
      batchId,
    },
  });

  // 2. Add to BullMQ with deterministic jobId to guarantee idempotency
  await emailQueue.add(
    "send-email",
    {
      emailJobId: emailJob.id,
      senderEmail,
      recipientEmail,
      subject,
      userId,
    },
    {
      delay: delayMs,
      jobId: emailJob.id,
    }
  );

  // 3. Update BullMQ Job ID reference in DB
  await prisma.emailJob.update({
    where: { id: emailJob.id },
    data: { bullmqJobId: emailJob.id },
  });

  // 4. Index in Elasticsearch
  await indexEmailDocument(emailJob);

  return emailJob;
}

export async function scheduleBatchEmails(payload: ScheduleBatchPayload) {
  const {
    userId,
    senderEmail,
    senderName,
    recipients,
    subject,
    body,
    startTime = new Date(),
    delayBetweenSeconds = 2,
    hourlyLimit = 100,
  } = payload;

  const baseTime = new Date(startTime).getTime();
  const batchId = `batch-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const createdJobs = [];

  for (let i = 0; i < recipients.length; i++) {
    const recipient = recipients[i];
    // Calculate scheduled time with incremental delay for each recipient
    const staggeredTime = new Date(baseTime + i * delayBetweenSeconds * 1000);

    const job = await scheduleEmail({
      userId,
      senderEmail,
      senderName,
      recipientEmail: recipient.email,
      recipientName: recipient.name,
      subject,
      body,
      scheduledFor: staggeredTime,
      delayBetweenSeconds,
      hourlyLimit,
      batchId,
    });

    createdJobs.push(job);
  }

  return { batchId, count: createdJobs.length, jobs: createdJobs };
}

export async function getScheduledEmails(userId: string) {
  return prisma.emailJob.findMany({
    where: {
      userId,
      status: { in: ["SCHEDULED", "PROCESSING"] },
    },
    orderBy: { scheduledFor: "asc" },
  });
}

export async function getSentEmails(userId: string) {
  return prisma.emailJob.findMany({
    where: {
      userId,
      status: "SENT",
    },
    orderBy: { sentAt: "desc" },
  });
}

export async function getEmailById(id: string, userId?: string) {
  const where: any = { id };
  if (userId) where.userId = userId;
  return prisma.emailJob.findFirst({ where });
}

export async function cancelScheduledEmail(id: string, userId: string) {
  const job = await prisma.emailJob.findFirst({
    where: { id, userId, status: "SCHEDULED" },
  });

  if (!job) {
    throw new Error("Job not found or cannot be cancelled.");
  }

  // Remove from BullMQ if present
  try {
    const bullJob = await emailQueue.getJob(job.id);
    if (bullJob) {
      await bullJob.remove();
    }
  } catch (err: any) {
    console.warn(`[Queue] Could not remove BullMQ job ${job.id}:`, err.message);
  }

  // Update DB status to CANCELLED
  const updated = await prisma.emailJob.update({
    where: { id },
    data: { status: "CANCELLED" },
  });

  // Update in Elasticsearch
  await indexEmailDocument(updated);

  return updated;
}
