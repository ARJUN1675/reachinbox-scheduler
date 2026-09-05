import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import axios from "axios";
import { OAuth2Client } from "google-auth-library";
import prisma from "../db/client";
import { config } from "../config/env";

const googleClientId = process.env.GOOGLE_CLIENT_ID || "";
const googleOAuthClient = new OAuth2Client(googleClientId);

export interface UserTokenPayload {
  id: string;
  email: string;
  name: string;
}

export function generateToken(payload: UserTokenPayload): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: "7d" });
}

export function verifyToken(token: string): UserTokenPayload {
  return jwt.verify(token, config.jwtSecret) as UserTokenPayload;
}

export async function verifyGoogleIdToken(credential: string): Promise<{
  email: string;
  name: string;
  avatar?: string;
  googleId: string;
}> {
  // 1. Try verification with Google OAuth2Client
  if (googleClientId) {
    try {
      const ticket = await googleOAuthClient.verifyIdToken({
        idToken: credential,
        audience: googleClientId,
      });
      const payload = ticket.getPayload();
      if (payload && payload.email) {
        return {
          email: payload.email,
          name: payload.name || payload.email.split("@")[0],
          avatar: payload.picture,
          googleId: payload.sub,
        };
      }
    } catch (err: any) {
      console.warn("[Google Auth] OAuth2Client verification warning:", err.message);
    }
  }

  // 2. Query Google tokeninfo API directly (works for any valid Google ID token)
  try {
    const res = await axios.get(`https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`, {
      timeout: 5000,
    });
    if (res.data && res.data.email) {
      return {
        email: res.data.email,
        name: res.data.name || res.data.email.split("@")[0],
        avatar: res.data.picture,
        googleId: res.data.sub,
      };
    }
  } catch (err: any) {
    console.warn("[Google Auth] tokeninfo verification warning:", err.message);
  }

  // If both verification methods fail, reject the token
  throw new Error("Invalid or unverified Google token. Ensure GOOGLE_CLIENT_ID is set and the token is a valid Google ID token.");
}

export async function loginOrRegisterGoogleUser(data: {
  email: string;
  name: string;
  avatar?: string;
  googleId?: string;
}) {
  const { email, name, avatar, googleId } = data;

  let user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        email,
        name,
        avatar: avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
        googleId,
      },
    });
  } else if (avatar && !user.avatar) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { avatar },
    });
  }

  // Ensure a Sender entry exists for the user's email so it appears in Compose "From" list
  try {
    await prisma.sender.upsert({
      where: { email: user.email },
      update: { name: user.name },
      create: {
        name: user.name,
        email: user.email,
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        user: user.email.split("@")[0] + "_ethereal",
        pass: "ethereal_pass",
        isDefault: false,
      },
    });
  } catch (err: any) {
    console.warn("[Auth] Failed to auto-create sender:", err.message);
  }

  const token = generateToken({ id: user.id, email: user.email, name: user.name });
  return { user, token };
}

export async function loginWithEmail(email: string, password?: string) {
  let user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    const passwordHash = password ? await bcrypt.hash(password, 10) : null;
    user = await prisma.user.create({
      data: {
        email,
        name: email.split("@")[0].replace(".", " "),
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(email)}`,
        passwordHash,
      },
    });
  } else if (password && user.passwordHash) {
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new Error("Invalid credentials");
    }
  }

  // Ensure a Sender entry exists for the user's email so it appears in Compose "From" list
  try {
    await prisma.sender.upsert({
      where: { email: user.email },
      update: { name: user.name },
      create: {
        name: user.name,
        email: user.email,
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        user: user.email.split("@")[0] + "_ethereal",
        pass: "ethereal_pass",
        isDefault: false,
      },
    });
  } catch (err: any) {
    console.warn("[Auth] Failed to auto-create sender:", err.message);
  }

  const token = generateToken({ id: user.id, email: user.email, name: user.name });
  return { user, token };
}
