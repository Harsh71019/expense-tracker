import { Injectable, Optional } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";

import { RuntimeConfigService } from "../config/runtime-config.service.js";
import { runScheduled, ScheduledRunCoordinator } from "../scheduler/scheduled-run.coordinator.js";
import { IdempotencyPostgresRepository } from "./idempotency-postgres.repository.js";

const IDEMPOTENCY_RETENTION_MS = 30 * 24 * 60 * 60 * 1_000;

@Injectable()
export class IdempotencyCleanupCron {
  constructor(
    private readonly config: RuntimeConfigService,
    private readonly records: IdempotencyPostgresRepository,
    @Optional() private readonly scheduler?: ScheduledRunCoordinator
  ) {}

  @Cron("30 3 * * *", { timeZone: "Asia/Kolkata" })
  async pruneExpired(): Promise<void> {
    if (this.config.env.SERVICE_ROLE !== "worker") return;

    await runScheduled(this.scheduler, "idempotency.cleanup", "daily", async () => {
      const cutoff = new Date(Date.now() - IDEMPOTENCY_RETENTION_MS);
      return this.records.systemDeleteExpired(cutoff);
    });
  }
}
