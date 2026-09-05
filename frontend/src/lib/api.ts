/// <reference types="vite/client" />
import axios from "axios";
import { User, Sender, EmailJob, EmailCounts, SlackStatus } from "../types";

const DEFAULT_BACKEND_URL = "https://reachinbox-scheduler-production-1b5f.up.railway.app/api";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL
  ? (import.meta.env.VITE_API_BASE_URL.endsWith("/api")
      ? import.meta.env.VITE_API_BASE_URL
      : `${import.meta.env.VITE_API_BASE_URL.replace(/\/$/, "")}/api`)
  : (import.meta.env.DEV ? "/api" : DEFAULT_BACKEND_URL);

const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("auth_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authApi = {
  loginWithGoogleCredential: async (credential: string) => {
    const res = await api.post<{ user: User; token: string }>("/auth/google", { credential });
    return res.data;
  },
  loginWithGoogle: async (data: { email: string; name: string; avatar?: string; googleId?: string }) => {
    const res = await api.post<{ user: User; token: string }>("/auth/google", data);
    return res.data;
  },
  loginWithEmail: async (email: string, password?: string) => {
    const res = await api.post<{ user: User; token: string }>("/auth/login", { email, password });
    return res.data;
  },
  getMe: async () => {
    const res = await api.get<{ user: User }>("/auth/me");
    return res.data;
  },
};

export const senderApi = {
  getSenders: async () => {
    const res = await api.get<{ senders: Sender[] }>("/senders");
    return res.data;
  },
  addSender: async (senderData: Partial<Sender>) => {
    const res = await api.post<{ sender: Sender }>("/senders", senderData);
    return res.data;
  },
};

export const emailApi = {
  getScheduled: async () => {
    const res = await api.get<{ emails: EmailJob[] }>("/emails/scheduled");
    return res.data;
  },
  getSent: async () => {
    const res = await api.get<{ emails: EmailJob[] }>("/emails/sent");
    return res.data;
  },
  getCounts: async () => {
    const res = await api.get<EmailCounts>("/emails/counts");
    return res.data;
  },
  search: async (q: string, status?: string) => {
    const res = await api.get<{ emails: EmailJob[]; total: number; source: string }>("/emails/search", {
      params: { q, status },
    });
    return res.data;
  },
  getById: async (id: string) => {
    const res = await api.get<{ email: EmailJob }>(`/emails/${id}`);
    return res.data;
  },
  schedule: async (payload: any) => {
    const res = await api.post<{ job?: EmailJob; batchId?: string; count?: number }>("/emails/schedule", payload);
    return res.data;
  },
  cancel: async (id: string) => {
    const res = await api.post<{ success: boolean; email: EmailJob }>(`/emails/${id}/cancel`);
    return res.data;
  },
  toggleStar: async (id: string) => {
    const res = await api.post<{ success: boolean; starred: boolean }>(`/emails/${id}/star`);
    return res.data;
  },
};

export const slackApi = {
  getStatus: async () => {
    const res = await api.get<SlackStatus>("/slack/status");
    return res.data;
  },
  getAuthorizeUrl: async () => {
    const res = await api.get<{ authorizeUrl: string }>("/slack/oauth/authorize");
    return res.data;
  },
  connectWebhook: async (webhookUrl: string) => {
    const res = await api.post<{ success: boolean; message: string }>("/slack/webhook", { webhookUrl });
    return res.data;
  },
  disconnect: async () => {
    const res = await api.post<{ success: boolean; message: string }>("/slack/disconnect");
    return res.data;
  },
  testAlert: async () => {
    const res = await api.post<{ success: boolean; message: string }>("/slack/test");
    return res.data;
  },
  triggerRateLimitTest: async (params?: { senderEmail?: string; hourlyLimit?: number }) => {
    const res = await api.post<{ success: boolean; alertDispatched: boolean; message: string }>(
      "/slack/trigger-rate-limit-test",
      params || {}
    );
    return res.data;
  },
};

export default api;
