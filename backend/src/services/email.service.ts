import prisma from "../db/client";
import { emailQueue } from "./queue.service";
import { indexEmailDocument } from "./elastic.service";
import { sendEmailViaSmtp } from "./smtp.service";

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
    scheduledFor,
    delayBetweenSeconds = 2,
    hourlyLimit = 100,
    batchId,
  } = payload;

  const now = Date.now();
  const scheduledDate = scheduledFor ? new Date(scheduledFor) : new Date();
  const delayMs = Math.max(0, scheduledDate.getTime() - now);

  // --- SEND NOW PATH: no future delay (<5s), send immediately synchronously ---
  if (delayMs < 5000) {
    const emailJob = await prisma.emailJob.create({
      data: {
        userId,
        senderEmail,
        senderName,
        recipientEmail,
        recipientName,
        subject,
        body,
        status: "PROCESSING",
        scheduledFor: scheduledDate,
        delayBetweenSeconds,
        hourlyLimit,
        batchId,
      },
    });

    try {
      const sendResult = await sendEmailViaSmtp({
        senderEmail,
        senderName,
        recipientEmail,
        recipientName,
        subject,
        body,
      });

      const sentAt = new Date();
      const completedJob = await prisma.emailJob.update({
        where: { id: emailJob.id },
        data: {
          status: "SENT",
          sentAt,
          etherealPreviewUrl: sendResult.previewUrl,
          etherealMessageId: sendResult.messageId,
        },
      });

      await indexEmailDocument(completedJob);
      console.log(`[Email] Sent immediately: ${emailJob.id} → ${recipientEmail}`);
      return completedJob;
    } catch (err: any) {
      const failedJob = await prisma.emailJob.update({
        where: { id: emailJob.id },
        data: { status: "FAILED", errorMessage: err.message },
      });
      await indexEmailDocument(failedJob);
      throw err;
    }
  }

  // --- SCHEDULED PATH: future time, use BullMQ queue ---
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

  await emailQueue.add(
    "send-email",
    { emailJobId: emailJob.id, senderEmail, recipientEmail, subject, userId },
    { delay: delayMs, jobId: emailJob.id }
  );

  await prisma.emailJob.update({
    where: { id: emailJob.id },
    data: { bullmqJobId: emailJob.id },
  });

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
