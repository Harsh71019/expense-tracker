import type { ConnectionOptions } from "bullmq";

/**
 * Returns plain BullMQ ConnectionOptions rather than an external ioredis instance.
 * When BullMQ receives ConnectionOptions it owns the underlying client lifecycle —
 * attaching error listeners and closing the socket cleanly on queue.close()/worker.close()
 * instead of leaking external ioredis connections on shutdown.
 */
export function createQueueConnection(redisUrl: string): ConnectionOptions {
  return { url: redisUrl, maxRetriesPerRequest: null };
}
