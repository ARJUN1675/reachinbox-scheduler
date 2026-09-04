import { Router, Response } from "express";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth.middleware";
import {
  scheduleEmail,
  scheduleBatchEmails,
  getScheduledEmails,
  getSentEmails,
  getEmailById,
  cancelScheduledEmail,
} from "../services/email.service";
import { searchEmailDocuments } from "../services/elastic.service";
import prisma from "../db/client";

const router = Router();

// Schedule single email or batch
router.post("/schedule", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      senderEmail,
      senderName,
      recipientEmail,
      recipients, // If array is passed for batch scheduling
      recipientName,
      subject,
      body,
      scheduledFor,
      delayBetweenSeconds,
      hourlyLimit,
    } = req.body;

    if (!senderEmail || !subject || !body) {
      return res.status(400).json({ error: "senderEmail, subject, and body are required." });
    }

    // Batch scheduling support (e.g. from uploaded CSV leads)
    if (Array.isArray(recipients) && recipients.length > 0) {
      const result = await scheduleBatchEmails({
        userId: req.user!.id,
        senderEmail,
        senderName,
        recipients,
        subject,
        body,
        startTime: scheduledFor,
        delayBetweenSeconds: delayBetweenSeconds ? parseInt(delayBetweenSeconds, 10) : 2,
        hourlyLimit: hourlyLimit ? parseInt(hourlyLimit, 10) : 100,
      });
      return res.status(201).json(result);
    }

    // Single email scheduling
    if (!recipientEmail) {
      return res.status(400).json({ error: "recipientEmail or recipients array is required." });
    }

    const job = await scheduleEmail({
      userId: req.user!.id,
      senderEmail,
      senderName,
      recipientEmail,
      recipientName,
      subject,
      body,
      scheduledFor,
      delayBetweenSeconds: delayBetweenSeconds ? parseInt(delayBetweenSeconds, 10) : 2,
      hourlyLimit: hourlyLimit ? parseInt(hourlyLimit, 10) : 100,
    });

    return res.status(201).json({ job });
  } catch (err: any) {
    console.error("[Email Routes] Schedule error:", err);
    return res.status(500).json({ error: err.message });
  }
});

// Get scheduled emails
router.get("/scheduled", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const emails = await getScheduledEmails(req.user!.id);
    return res.json({ emails });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Get sent emails
router.get("/sent", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const emails = await getSentEmails(req.user!.id);
    return res.json({ emails });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Counts for navigation badges
router.get("/counts", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const [scheduledCount, sentCount] = await Promise.all([
      prisma.emailJob.count({
        where: { userId, status: { in: ["SCHEDULED", "PROCESSING"] } },
      }),
      prisma.emailJob.count({
        where: { userId, status: "SENT" },
      }),
    ]);

    return res.json({ scheduled: scheduledCount, sent: sentCount });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Elasticsearch search endpoint
router.get("/search", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const query = (req.query.q as string) || "";
    const status = (req.query.status as string) || undefined;
    const limit = parseInt((req.query.limit as string) || "50", 10);
    const offset = parseInt((req.query.offset as string) || "0", 10);

    const result = await searchEmailDocuments(query, {
      userId: req.user!.id,
      status,
      limit,
      offset,
    });

    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Get single email details
router.get("/:id", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const email = await getEmailById(id, req.user!.id);
    if (!email) {
      return res.status(404).json({ error: "Email not found" });
    }
    return res.json({ email });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Cancel a scheduled email
router.post("/:id/cancel", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const email = await cancelScheduledEmail(id, req.user!.id);
    return res.json({ success: true, email });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// Toggle star state
router.post("/:id/star", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const email = await prisma.emailJob.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!email) {
      return res.status(404).json({ error: "Email not found" });
    }

    const updated = await prisma.emailJob.update({
      where: { id: email.id },
      data: { starred: !email.starred },
    });

    return res.json({ success: true, starred: updated.starred });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
