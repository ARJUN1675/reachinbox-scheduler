import { esClient, ES_INDEX } from "../config/elastic";
import prisma from "../db/client";

export async function indexEmailDocument(email: any) {
  if (!esClient) return;
  try {
    await esClient.index({
      index: ES_INDEX,
      id: email.id,
      document: {
        id: email.id,
        userId: email.userId,
        senderEmail: email.senderEmail,
        senderName: email.senderName,
        recipientEmail: email.recipientEmail,
        recipientName: email.recipientName,
        subject: email.subject,
        body: email.body,
        status: email.status,
        scheduledFor: email.scheduledFor ? new Date(email.scheduledFor).toISOString() : null,
        sentAt: email.sentAt ? new Date(email.sentAt).toISOString() : null,
        delayBetweenSeconds: email.delayBetweenSeconds,
        hourlyLimit: email.hourlyLimit,
        etherealPreviewUrl: email.etherealPreviewUrl,
        etherealMessageId: email.etherealMessageId,
        createdAt: email.createdAt ? new Date(email.createdAt).toISOString() : new Date().toISOString(),
      },
    });
  } catch (err: any) {
    console.error(`[Elasticsearch] Failed to index email ${email.id}:`, err.message);
  }
}

export async function searchEmailDocuments(
  searchTerm: string,
  options: { userId?: string; status?: string; limit?: number; offset?: number } = {}
) {
  const { userId, status, limit = 50, offset = 0 } = options;

  try {
    if (!esClient) {
      throw new Error("Elasticsearch is disabled");
    }

    const mustClauses: any[] = [];

    if (userId) {
      mustClauses.push({ term: { userId } });
    }

    if (status && status !== "ALL") {
      mustClauses.push({ term: { status } });
    }

    if (searchTerm && searchTerm.trim().length > 0) {
      mustClauses.push({
        multi_match: {
          query: searchTerm.trim(),
          fields: ["subject^3", "body", "recipientEmail^2", "senderEmail^2", "recipientName", "senderName"],
          fuzziness: "AUTO",
        },
      });
    } else {
      mustClauses.push({ match_all: {} });
    }

    const response = await esClient.search({
      index: ES_INDEX,
      from: offset,
      size: limit,
      sort: [{ createdAt: { order: "desc" } }],
      query: {
        bool: {
          must: mustClauses,
        },
      },
    });

    const hits = response.hits.hits.map((hit: any) => hit._source);
    const total = typeof response.hits.total === "number" ? response.hits.total : (response.hits.total?.value || 0);

    return { emails: hits, total, source: "elasticsearch" };
  } catch (err: any) {
    console.warn(`[Elasticsearch] Search query failed, falling back to PostgreSQL:`, err.message);

    // Graceful fallback to PostgreSQL query
    const where: any = {};
    if (userId) where.userId = userId;
    if (status && status !== "ALL") where.status = status;

    if (searchTerm && searchTerm.trim().length > 0) {
      const q = searchTerm.trim();
      where.OR = [
        { subject: { contains: q, mode: "insensitive" } },
        { body: { contains: q, mode: "insensitive" } },
        { recipientEmail: { contains: q, mode: "insensitive" } },
        { senderEmail: { contains: q, mode: "insensitive" } },
      ];
    }

    const [emails, total] = await Promise.all([
      prisma.emailJob.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset,
      }),
      prisma.emailJob.count({ where }),
    ]);

    return { emails, total, source: "postgres_fallback" };
  }
}
