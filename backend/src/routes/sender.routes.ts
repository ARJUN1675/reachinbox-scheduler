import { Router, Request, Response } from "express";
import prisma from "../db/client";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  try {
    let senders = await prisma.sender.findMany({
      orderBy: { isDefault: "desc" },
    });

    // If no senders exist, ensure default senders matching Figma are present
    if (senders.length === 0) {
      await prisma.sender.createMany({
        data: [
          {
            name: "Oliver Brown",
            email: "oliver.brown@domain.io",
            host: "smtp.ethereal.email",
            port: 587,
            secure: false,
            user: "oliver_ethereal",
            pass: "ethereal_pass",
            isDefault: true,
          },
          {
            name: "Amanda Clark",
            email: "amanda.clark@domain.io",
            host: "smtp.ethereal.email",
            port: 587,
            secure: false,
            user: "amanda_ethereal",
            pass: "ethereal_pass",
            isDefault: false,
          },
          {
            name: "ReachInbox Support",
            email: "support@reachinbox.ai",
            host: "smtp.ethereal.email",
            port: 587,
            secure: false,
            user: "support_ethereal",
            pass: "ethereal_pass",
            isDefault: false,
          },
        ],
      });
      senders = await prisma.sender.findMany();
    }

    return res.json({ senders });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const { name, email, host, port, secure, user, pass, isDefault } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: "Name and email are required" });
    }

    const sender = await prisma.sender.upsert({
      where: { email },
      update: {
        name,
        host: host || "smtp.ethereal.email",
        port: port || 587,
        secure: !!secure,
        user: user || "ethereal_user",
        pass: pass || "ethereal_pass",
        isDefault: !!isDefault,
      },
      create: {
        name,
        email,
        host: host || "smtp.ethereal.email",
        port: port || 587,
        secure: !!secure,
        user: user || "ethereal_user",
        pass: pass || "ethereal_pass",
        isDefault: !!isDefault,
      },
    });

    return res.json({ sender });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
