import axios from "axios";
import prisma from "../db/client";
import { config } from "../config/env";

export async function sendSlackRateLimitAlert(params: {
  userId?: string;
  senderEmail: string;
  hourlyLimit: number;
  currentCount: number;
  rescheduledTo: Date;
  jobId: string;
  recipientEmail: string;
}) {
  const { userId, senderEmail, hourlyLimit, currentCount, rescheduledTo, jobId, recipientEmail } = params;

  // Retrieve user webhook if userId is provided, else fallback to global webhook
  let webhookUrl: string | null = null;

  if (userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { slackWebhookUrl: true },
    });
    if (user?.slackWebhookUrl) {
      webhookUrl = user.slackWebhookUrl;
    }
  }

  if (!webhookUrl && config.slackWebhookUrl) {
    webhookUrl = config.slackWebhookUrl;
  }

  if (!webhookUrl) {
    console.log(`[Slack] No Slack webhook configured for sender ${senderEmail}. Alert skipped cleanly.`);
    return false;
  }

  const formattedTime = rescheduledTo.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  const payload = {
    text: `?? Rate Limit Exceeded for Sender: ${senderEmail}`,
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: "?? ReachInbox Rate Limit Triggered",
          emoji: true,
        },
      },
      {
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*Sender Account:*\n\`${senderEmail}\``,
          },
          {
            type: "mrkdwn",
            text: `*Hourly Limit:*\n*${hourlyLimit} emails/hour*`,
          },
          {
            type: "mrkdwn",
            text: `*Current Attempts:*\n${currentCount} in current hour window`,
          },
          {
            type: "mrkdwn",
            text: `*Rescheduled Window:*\n*${formattedTime}*`,
          },
        ],
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `?? *Job ID:* \`${jobId}\` | *Next Recipient:* \`${recipientEmail}\` | Automatic zero-drop reschedule applied.`,
          },
        ],
      },
    ],
  };

  try {
    console.log(`[Slack] Dispatching live rate limit alert to Slack webhook for ${senderEmail}...`);
    const response = await axios.post(webhookUrl, payload, { timeout: 8000 });
    console.log(`[Slack] Alert successfully delivered to Slack! Status: ${response.status}`);
    return true;
  } catch (err: any) {
    console.error(`[Slack] Failed to send Slack alert:`, err.message);
    return false;
  }
}

export async function sendSlackTestAlert(webhookUrl: string, senderName: string = "ReachInbox Admin") {
  const payload = {
    text: "? Slack Notification Connected to ReachInbox Email Scheduler!",
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: "? Slack Integration Active",
          emoji: true,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `Hello *${senderName}*! Your Slack workspace has been successfully connected to the *ReachInbox Full-Stack Email Job Scheduler*. You will receive real-time notifications whenever an hourly rate limit is reached.`,
        },
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `Connected at ${new Date().toLocaleString()}`,
          },
        ],
      },
    ],
  };

  const response = await axios.post(webhookUrl, payload, { timeout: 8000 });
  return response.data;
}
