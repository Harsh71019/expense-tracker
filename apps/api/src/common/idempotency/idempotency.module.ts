import { Global, Module } from "@nestjs/common";

import { IdempotencyCleanupCron } from "./idempotency-cleanup.cron.js";
import { IdempotencyPostgresRepository } from "./idempotency-postgres.repository.js";
import { IdempotencyPostgresService } from "./idempotency-postgres.service.js";

@Global()
@Module({
  providers: [IdempotencyPostgresRepository, IdempotencyPostgresService, IdempotencyCleanupCron],
  exports: [IdempotencyPostgresService]
})
export class IdempotencyModule {}
