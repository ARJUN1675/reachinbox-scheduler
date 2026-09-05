import { Router, Request, Response } from "express";
import axios from "axios";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth.middleware";
import prisma from "../db/client";
import { sendSlackTestAlert, sendSlackRateLimitAlert } from "../services/slack.service";

const router = Router();

// ─── Slack OAuth 2.0 Config ─────────────────────────────────────────────────
const SLACK_CLIENT_ID = process.env.SLACK_CLIENT_ID || "";
const SLACK_CLIENT_SECRET = process.env.SLACK_CLIENT_SECRET || "";
const SLACK_REDIRECT_URI = process.env.SLACK_REDIRECT_URI || "http://localhost:5000/api/slack/oauth/callback";
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

// ─── OAuth Step 1: Redirect user to Slack authorization page ────────────────
// GET /api/slack/oauth/authorize
router.get("/oauth/authorize", requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!SLACK_CLIENT_ID) {
    return res.status(400).json({
      error: "SLACK_CLIENT_ID is not configured. Please set it in your environment variables.",
    });
  }

  // Encode user ID in state param so we know who to save the token for after callback
  const state = Buffer.from(JSON.stringify({ userId: req.user!.id })).toString("base64url");

  const slackAuthUrl = new URL("https://slack.com/oauth/v2/authorize");
  slackAuthUrl.searchParams.set("client_id", SLACK_CLIENT_ID);
  slackAuthUrl.searchParams.set("scope", "incoming-webhook,chat:write");
  slackAuthUrl.searchParams.set("redirect_uri", SLACK_REDIRECT_URI);
  slackAuthUrl.searchParams.set("state", state);

  return res.json({ authorizeUrl: slackAuthUrl.toString() });
});

// ─── OAuth Step 2: Slack redirects back here with ?code=... ─────────────────
// GET /api/slack/oauth/callback
router.get("/oauth/callback", async (req: Request, res: Response) => {
  const { code, state, error } = req.query;

  if (error) {
    console.warn("[Slack OAuth] User denied access:", error);
    return res.redirect(`${FRONTEND_URL}?slack_error=access_denied`);
  }

  if (!code || !state) {
    return res.redirect(`${FRONTEND_URL}?slack_error=missing_params`);
  }

  // Decode state to get userId
  let userId: string;
  try {
    const decoded = JSON.parse(Buffer.from(state as string, "base64url").toString("utf-8"));
    userId = decoded.userId;
    if (!userId) throw new Error("Missing userId in state");
  } catch (err) {
    console.error("[Slack OAuth] Invalid state param:", err);
    return res.redirect(`${FRONTEND_URL}?slack_error=invalid_state`);
  }

  try {
    // Exchange code for access token
    const tokenRes = await axios.post(
      "https://slack.com/api/oauth.v2.access",
      new URLSearchParams({
        code: code as string,
        client_id: SLACK_CLIENT_ID,
        client_secret: SLACK_CLIENT_SECRET,
        redirect_uri: SLACK_REDIRECT_URI,
      }).toString(),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );

    const data = tokenRes.data;

    if (!data.ok) {
      console.error("[Slack OAuth] Token exchange failed:", data.error);
      return res.redirect(`${FRONTEND_URL}?slack_error=${encodeURIComponent(data.error)}`);
    }

    // Extract the incoming webhook URL from the OAuth response
    const webhookUrl = data.incoming_webhook?.url;
    const channelName = data.incoming_webhook?.channel || "unknown";
    const teamName = data.team?.name || "unknown";

    if (!webhookUrl) {
      console.error("[Slack OAuth] No incoming webhook URL in response");
      return res.redirect(`${FRONTEND_URL}?slack_error=no_webhook_url`);
    }

    // Save webhook URL + metadata to user record
    await prisma.user.update({
      where: { id: userId },
      data: { slackWebhookUrl: webhookUrl },
    });

    console.log(`[Slack OAuth] Connected for user ${userId}: ${teamName} / ${channelName}`);

    // Send a welcome alert
    try {
      await sendSlackTestAlert(webhookUrl, "ReachInbox");
    } catch (alertErr: any) {
      console.warn("[Slack OAuth] Welcome alert failed:", alertErr.message);
    }

    return res.redirect(`${FRONTEND_URL}?slack_connected=true&channel=${encodeURIComponent(channelName)}`);
  } catch (err: any) {
    console.error("[Slack OAuth] Error during token exchange:", err.message);
    return res.redirect(`${FRONTEND_URL}?slack_error=server_error`);
  }
});

// ─── Legacy: manual webhook URL (kept for backward compatibility) ─────────────
// POST /api/slack/webhook
router.post("/webhook", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { webhookUrl } = req.body;
    if (!webhookUrl || !webhookUrl.startsWith("https://hooks.slack.com/")) {
      return res.status(400).json({
        error: "Please provide a valid Slack incoming webhook URL (starts with https://hooks.slack.com/)",
      });
    }

    await prisma.user.update({
      where: { id: req.user!.id },
      data: { slackWebhookUrl: webhookUrl },
    });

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

// ─── Status ──────────────────────────────────────────────────────────────────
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
      oauthEnabled: Boolean(SLACK_CLIENT_ID),
      maskedUrl: user?.slackWebhookUrl
        ? user.slackWebhookUrl.replace(
            /(hooks\.slack\.com\/services\/[A-Z0-9]+\/[A-Z0-9]+\/).+/,
            "$1********"
          )
        : null,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// ─── Disconnect ───────────────────────────────────────────────────────────────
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

// ─── Test Alert ───────────────────────────────────────────────────────────────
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

// ─── Trigger Rate Limit Test ──────────────────────────────────────────────────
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
