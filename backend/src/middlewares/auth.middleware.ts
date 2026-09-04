import { Request, Response, NextFunction } from "express";
import { verifyToken, UserTokenPayload } from "../services/auth.service";
import prisma from "../db/client";

export interface AuthenticatedRequest extends Request {
  user?: UserTokenPayload;
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      const payload = verifyToken(token);
      req.user = payload;
      return next();
    }

    // Fallback: If no token, check for default demo user or create Oliver Brown
    let demoUser = await prisma.user.findFirst({
      where: { email: "oliver.brown@domain.io" },
    });

    if (!demoUser) {
      demoUser = await prisma.user.create({
        data: {
          name: "Oliver Brown",
          email: "oliver.brown@domain.io",
          avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces",
        },
      });
    }

    req.user = {
      id: demoUser.id,
      email: demoUser.email,
      name: demoUser.name,
    };

    return next();
  } catch (err: any) {
    return res.status(401).json({ error: "Unauthorized: Invalid or expired token" });
  }
}
