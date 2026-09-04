import { Client } from "@elastic/elasticsearch";
import { config } from "./env";

export const esClient = new Client({
  node: config.elasticsearch.node,
});

export const ES_INDEX = config.elasticsearch.index;

export async function initElasticsearchIndex() {
  try {
    const exists = await esClient.indices.exists({ index: ES_INDEX });
    if (!exists) {
      console.log(`[Elasticsearch] Creating index '${ES_INDEX}'...`);
      await esClient.indices.create({
        index: ES_INDEX,
        mappings: {
          properties: {
            id: { type: "keyword" },
            userId: { type: "keyword" },
            senderEmail: { type: "text", fields: { keyword: { type: "keyword" } } },
            senderName: { type: "text" },
            recipientEmail: { type: "text", fields: { keyword: { type: "keyword" } } },
            recipientName: { type: "text" },
            subject: { type: "text", analyzer: "standard" },
            body: { type: "text", analyzer: "standard" },
            status: { type: "keyword" },
            scheduledFor: { type: "date" },
            sentAt: { type: "date" },
            delayBetweenSeconds: { type: "integer" },
            hourlyLimit: { type: "integer" },
            etherealPreviewUrl: { type: "keyword" },
            etherealMessageId: { type: "keyword" },
            createdAt: { type: "date" },
          },
        },
      });
      console.log(`[Elasticsearch] Index '${ES_INDEX}' created successfully.`);
    } else {
      console.log(`[Elasticsearch] Index '${ES_INDEX}' already exists.`);
    }
  } catch (err: any) {
    console.warn("[Elasticsearch] Initialization warning (will retry on operations):", err.message);
  }
}
