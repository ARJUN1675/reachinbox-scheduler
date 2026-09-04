import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import prisma from "../db/client";
import { config } from "../config/env";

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

  const token = generateToken({ id: user.id, email: user.email, name: user.name });
  return { user, token };
}

export async function loginWithEmail(email: string, password?: string) {
  let user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    // Auto-register for easy developer onboarding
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

  const token = generateToken({ id: user.id, email: user.email, name: user.name });
  return { user, token };
}
