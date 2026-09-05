import Redis from "ioredis";
import { config } from "./env";

const redisUrl = process.env.REDIS_URL;

export const redisClient = redisUrl
  ? new Redis(redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    })
  : new Redis({
      host: config.redis.host,
      port: config.redis.port,
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    });

redisClient.on("connect", () => {
  console.log("[Redis] Connected successfully to Redis server!");
});

redisClient.on("error", (err) => {
  console.error("[Redis] Connection error:", err.message);
});

export default redisClient;
