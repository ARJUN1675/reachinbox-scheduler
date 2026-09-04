import { Router, Request, Response } from "express";
import { loginOrRegisterGoogleUser, loginWithEmail, verifyGoogleIdToken } from "../services/auth.service";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth.middleware";
import prisma from "../db/client";

const router = Router();

router.post("/google", async (req: Request, res: Response) => {
  try {
    const { credential, email, name, avatar, googleId } = req.body;

    // Real Google OAuth Credential Verification
    if (credential) {
      const googleProfile = await verifyGoogleIdToken(credential);
      const result = await loginOrRegisterGoogleUser({
        email: googleProfile.email,
        name: googleProfile.name,
        avatar: googleProfile.avatar,
        googleId: googleProfile.googleId,
      });
      return res.json(result);
    }

    // Direct payload fallback
    if (!email) {
      return res.status(400).json({ error: "Google credential or email is required" });
    }

    const result = await loginOrRegisterGoogleUser({
      email,
      name: name || email.split("@")[0],
      avatar,
      googleId,
    });

    return res.json(result);
  } catch (err: any) {
    console.error("[Auth Routes] Google login error:", err.message);
    return res.status(400).json({ error: "Google authentication failed: " + err.message });
  }
});

router.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    const result = await loginWithEmail(email, password);
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

router.get("/me", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        name: true,
        avatar: true,
        slackWebhookUrl: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    return res.json({ user });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
