import { Request, Response, NextFunction } from "express";
import { verifyToken, UserTokenPayload } from "../services/auth.service";

export interface AuthenticatedRequest extends Request {
  user?: UserTokenPayload;
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: Missing or invalid token" });
    }

    const token = authHeader.split(" ")[1];
    if (!token) {
      return res.status(401).json({ error: "Unauthorized: Token missing" });
    }

    const payload = verifyToken(token);
    req.user = payload;
    return next();
  } catch (err: any) {
    return res.status(401).json({ error: "Unauthorized: Invalid or expired token" });
  }
}
