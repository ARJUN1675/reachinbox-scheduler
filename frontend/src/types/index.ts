export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  slackWebhookUrl?: string;
}

export interface Sender {
  id: string;
  name: string;
  email: string;
  host: string;
  port: number;
  isDefault: boolean;
}

export interface EmailJob {
  id: string;
  userId: string;
  senderEmail: string;
  senderName?: string;
  recipientEmail: string;
  recipientName?: string;
  subject: string;
  body: string;
  status: "SCHEDULED" | "PROCESSING" | "SENT" | "FAILED" | "CANCELLED";
  scheduledFor: string;
  sentAt?: string | null;
  delayBetweenSeconds: number;
  hourlyLimit: number;
  etherealPreviewUrl?: string | null;
  etherealMessageId?: string | null;
  errorMessage?: string | null;
  starred?: boolean;
  rescheduledCount?: number;
  attachments?: any[];
  createdAt: string;
}

export interface EmailCounts {
  scheduled: number;
  sent: number;
}

export interface SlackStatus {
  connected: boolean;
  maskedUrl?: string | null;
  oauthEnabled?: boolean;
  webhookConfigured?: boolean;
}

