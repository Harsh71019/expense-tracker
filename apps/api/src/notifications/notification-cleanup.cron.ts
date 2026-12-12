import { Injectable, Optional } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";

import { RuntimeConfigService } from "../common/config/runtime-config.service.js";
import {
  runScheduled,
  ScheduledRunCoordinator
} from "../common/scheduler/scheduled-run.coordinator.js";
import { NotificationOutboxRepository } from "./notification-outbox.repository.js";

const OUTBOX_RETENTION_MS = 30 * 24 * 60 * 60 * 1_000;

@Injectable()
export class NotificationCleanupCron {
  constructor(
    private readonly config: RuntimeConfigService,
    private readonly outbox: NotificationOutboxRepository,
    @Optional() private readonly scheduler?: ScheduledRunCoordinator
  ) {}

  @Cron("45 3 * * *", { timeZone: "Asia/Kolkata" })
  async pruneTerminal(): Promise<void> {
    if (this.config.env.SERVICE_ROLE !== "worker") return;

    await runScheduled(this.scheduler, "notifications.cleanup", "daily", async () => {
      const cutoff = new Date(Date.now() - OUTBOX_RETENTION_MS);
      return this.outbox.systemDeleteTerminalBefore(cutoff);
    });
  }
}
