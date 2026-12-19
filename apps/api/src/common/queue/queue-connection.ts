import type { ConnectionOptions, Worker } from "bullmq";
import type { Logger } from "nestjs-pino";

import { LogEvent } from "../logging/events.js";

/**
 * Returns plain BullMQ ConnectionOptions rather than an external ioredis instance.
 * When BullMQ receives ConnectionOptions it owns the underlying client lifecycle —
 * attaching error listeners and closing the socket cleanly on queue.close()/worker.close()
 * instead of leaking external ioredis connections on shutdown.
 */
export function createQueueConnection(redisUrl: string): ConnectionOptions {
  return { url: redisUrl, maxRetriesPerRequest: null };
}

/**
 * Attaches an `"error"` listener to a BullMQ Worker so Redis disconnects or
 * lock-renewal errors are logged instead of crashing the Node process with
 * `Unhandled 'error' event`.
 */
export function attachWorkerErrorListener<T, R = unknown, N extends string = string>(
  worker: Worker<T, R, N>,
  queueName: string,
  logger: Pick<Logger, "error">
): Worker<T, R, N> {
  return worker.on("error", (error: Error) => {
    logger.error(
      { event: LogEvent.QueueWorkerError, queue: queueName, err: error },
      "queue worker error"
    );
  });
}
