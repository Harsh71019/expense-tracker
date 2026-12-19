import { randomUUID } from "node:crypto";

import type { Job } from "bullmq";
import { Worker } from "bullmq";
import type { Logger } from "nestjs-pino";

import { RuntimeConfigService } from "../../common/config/runtime-config.service.js";
import { LoggingContextService } from "../../common/logging/logging-context.service.js";
import {
  attachWorkerErrorListener,
  createQueueConnection
} from "../../common/queue/queue-connection.js";
import {
  COMPUTE_CASHFLOW_FORECAST_JOB_NAME,
  CASHFLOW_FORECAST_QUEUE_NAME,
  CashflowForecastJobDataSchema,
  type CashflowForecastJobData
} from "./forecasting.queue.js";
import { ForecastingService } from "./forecasting.service.js";

export function startForecastingWorker(
  config: RuntimeConfigService,
  service: ForecastingService,
  logger: Pick<Logger, "log" | "error">,
  context: LoggingContextService = new LoggingContextService()
): Worker<CashflowForecastJobData> {
  return attachWorkerErrorListener(
    new Worker<CashflowForecastJobData>(
      CASHFLOW_FORECAST_QUEUE_NAME,
      async (job: Job<CashflowForecastJobData>) => {
        const data = CashflowForecastJobDataSchema.parse(job.data);
        return context.run(
          {
            reqId: job.id ?? randomUUID(),
            jobId: job.id ?? data.userId,
            jobName: job.name,
            userId: data.userId
          },
          async () => {
            const snapshots = await service.computeUser(data.userId, new Date(data.asOf));
            const [first] = snapshots;
            logger.log(
              {
                event: "forecast.computed",
                model: first?.model,
                horizons: snapshots.map((snapshot) => snapshot.horizonDays),
                rowsScanned: first?.resources.rowsScanned
              },
              "cash-flow forecast snapshot completed"
            );
          }
        );
      },
      { connection: createQueueConnection(config.env.REDIS_URL) }
    ).on("failed", (job, error) =>
      logger.error(
        {
          event: "forecast.failed",
          jobName: job?.name ?? COMPUTE_CASHFLOW_FORECAST_JOB_NAME,
          err: error
        },
        "cash-flow forecast failed"
      )
    ),
    CASHFLOW_FORECAST_QUEUE_NAME,
    logger
  );
}
