import { Router, Response } from "express";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth.middleware";
import prisma from "../db/client";
import { sendSlackTestAlert, sendSlackRateLimitAlert } from "../services/slack.service";

const router = Router();

router.get("/status", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { slackWebhookUrl: true },
    });

    const isConnected = Boolean(user?.slackWebhookUrl);
    return res.json({
      connected: isConnected,
      webhookConfigured: isConnected,
      maskedUrl: user?.slackWebhookUrl
        ? user.slackWebhookUrl.replace(/(hooks\.slack\.com\/services\/[A-Z0-9]+\/[A-Z0-9]+\/).+/, "$1********")
        : null,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/webhook", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { webhookUrl } = req.body;
    if (!webhookUrl || !webhookUrl.startsWith("https://hooks.slack.com/")) {
      return res.status(400).json({ error: "Please provide a valid Slack incoming webhook URL (starts with https://hooks.slack.com/)" });
    }

    // Update user record
    await prisma.user.update({
      where: { id: req.user!.id },
      data: { slackWebhookUrl: webhookUrl },
    });

    // Optionally send verification alert
    try {
      await sendSlackTestAlert(webhookUrl, req.user!.name);
    } catch (testErr: any) {
      console.warn("[Slack] Test ping error:", testErr.message);
    }

    return res.json({ success: true, message: "Slack webhook connected successfully!" });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/disconnect", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await prisma.user.update({
      where: { id: req.user!.id },
      data: { slackWebhookUrl: null },
    });

    return res.json({ success: true, message: "Slack disconnected." });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/test", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { slackWebhookUrl: true, name: true },
    });

    if (!user?.slackWebhookUrl) {
      return res.status(400).json({ error: "No Slack webhook configured yet. Please connect Slack first." });
    }

    await sendSlackTestAlert(user.slackWebhookUrl, user.name);
    return res.json({ success: true, message: "Test alert dispatched to Slack!" });
  } catch (err: any) {
    return res.status(500).json({ error: "Failed to dispatch alert to Slack: " + err.message });
  }
});

router.post("/trigger-rate-limit-test", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { slackWebhookUrl: true, email: true },
    });

    const senderEmail = req.body.senderEmail || "oliver.brown@domain.io";
    const hourlyLimit = req.body.hourlyLimit || 10;
    const currentCount = 11;
    const nextHour = new Date(Date.now() + 3600 * 1000);

    const alertSent = await sendSlackRateLimitAlert({
      userId: req.user!.id,
      senderEmail,
      hourlyLimit,
      currentCount,
      rescheduledTo: nextHour,
      jobId: "demo-test-job-001",
      recipientEmail: "demo.lead@company.com",
    });

    return res.json({
      success: true,
      alertDispatched: alertSent,
      message: alertSent
        ? "Live rate limit alert dispatched to Slack!"
        : "Rate limit simulated (no Slack webhook connected to receive it).",
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
