import Redis from "ioredis";
import { config } from "./env";

export const redisClient = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

redisClient.on("connect", () => {
  console.log("[Redis] Connected successfully to", `${config.redis.host}:${config.redis.port}`);
});

redisClient.on("error", (err) => {
  console.error("[Redis] Error:", err.message);
});

export default redisClient;
