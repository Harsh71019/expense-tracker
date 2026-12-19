import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import type { ExecutionContext } from "@nestjs/common";
import { Logger, LoggerModule } from "nestjs-pino";
import pino from "pino";
import type { Request } from "express";

import { BalancesModule } from "./balances/balances.module.js";
import { BillsModule } from "./bills/bills.module.js";
import { RuntimeConfigModule } from "./common/config/runtime-config.module.js";
import { RuntimeConfigService } from "./common/config/runtime-config.service.js";
import { DbModule } from "./common/db/db.module.js";
import { LoggingContextService } from "./common/logging/logging-context.service.js";
import { LoggingModule } from "./common/logging/logging.module.js";
import { createPinoDestination } from "./common/logging/pino-destination.js";
import { PINO_REDACT_PATHS } from "./common/logging/redact-paths.js";
import { resolveRequestId } from "./common/logging/request-context.middleware.js";
import { ResponseBodyLoggingInterceptor } from "./common/logging/response-body-logging.interceptor.js";
import { MetricsController } from "./common/observability/metrics.controller.js";
import { ObservabilityModule } from "./common/observability/observability.module.js";
import { IdempotencyModule } from "./common/idempotency/idempotency.module.js";
import { RedisModule } from "./common/redis/redis.module.js";
import { RedisService } from "./common/redis/redis.service.js";
import { SchedulerModule } from "./common/scheduler/scheduler.module.js";
import { RedisThrottlerStorage } from "./common/throttler/redis-throttler.storage.js";
import { throttleTracker } from "./common/throttler/throttle-tracker.js";
import { AuthGuard } from "./auth/auth.guard.js";
import { AuthModule } from "./auth/auth.module.js";
import { AccountsModule } from "./accounts/accounts.module.js";
import { ApiKeysModule } from "./api-keys/api-keys.module.js";
import { AssetsModule } from "./assets/assets.module.js";
import { AssetFundingsModule } from "./asset-fundings/asset-fundings.module.js";
import { TransactionAssetFundingHookModule } from "./asset-fundings/transaction-asset-funding-hook.module.js";
import { AuditModule } from "./audit/audit.module.js";
import { BudgetsModule } from "./budgets/budgets.module.js";
import { CategoriesModule } from "./categories/categories.module.js";
import { CategoryRulesModule } from "./category-rules/category-rules.module.js";
import { DashboardModule } from "./dashboard/dashboard.module.js";
import { EmisModule } from "./emis/emis.module.js";
import { ExportModule } from "./export/export.module.js";
import { FinancialProfilesModule } from "./financial-profiles/financial-profiles.module.js";
import { FinancialDiagnosticModule } from "./financial-diagnostic/financial-diagnostic.module.js";
import { FinancialSafetyModule } from "./financial-safety/financial-safety.module.js";
import { HealthModule } from "./health/health.module.js";
import { GoalsModule } from "./goals/goals.module.js";
import { ImportsModule } from "./imports/imports.module.js";
import { PortfolioImportsModule } from "./portfolio-imports/portfolio-imports.module.js";
import { ForecastingModule } from "./insights/forecasting/forecasting.module.js";
import { NotificationsModule } from "./notifications/notifications.module.js";
import { OpenApiModule } from "./openapi/openapi.module.js";
import { PendingTransactionsModule } from "./pending-transactions/pending-transactions.module.js";
import { RecurringModule } from "./recurring/recurring.module.js";
import { RecurringDetectionModule } from "./recurring-detection/recurring-detection.module.js";
import { RetirementModule } from "./retirement/retirement.module.js";
import { SpendingChangeDetectionModule } from "./spending-change-detection/spending-change-detection.module.js";
import { TransactionReconciliationHookModule } from "./recurring/transaction-reconciliation-hook.module.js";
import { ReceivablesModule } from "./receivables/receivables.module.js";
import { ReceivableTransactionReversalPolicyModule } from "./receivables/receivable-transaction-reversal-policy.module.js";
import { NetWorthModule } from "./net-worth/net-worth.module.js";
import { ReportsModule } from "./reports/reports.module.js";
import { ReviewInboxModule } from "./review-inbox/review-inbox.module.js";
import { SafetyBufferModule } from "./safety-buffer/safety-buffer.module.js";
import { SpendingWarningsModule } from "./spending-warnings/spending-warnings.module.js";
import { UserProfilesModule } from "./user-profiles/user-profiles.module.js";
import { TransactionsModule } from "./transactions/transactions.module.js";

const UNTHROTTLED_PATHS = new Set(["/api/healthz", "/api/readyz", "/api/v1/metrics"]);

function isUnthrottledPath(context: ExecutionContext): boolean {
  const request = context.switchToHttp().getRequest<Request>();
  return UNTHROTTLED_PATHS.has(request.path);
}

@Module({
  imports: [
    RuntimeConfigModule,
    DbModule,
    RedisModule,
    IdempotencyModule,
    BalancesModule,
    LoggingModule,
    ObservabilityModule,
    SchedulerModule,
    ScheduleModule.forRoot(),
    ThrottlerModule.forRootAsync({
      inject: [RedisService, RuntimeConfigService, Logger],
      useFactory: (redis: RedisService, config: RuntimeConfigService, logger: Logger) => ({
        skipIf: (context: ExecutionContext) =>
          config.env.DISABLE_RATE_LIMITING || isUnthrottledPath(context),
        getTracker: (request) => throttleTracker(request),
        storage: new RedisThrottlerStorage(redis, logger),
        throttlers: [{ ttl: 60_000, limit: 300, blockDuration: 60_000 }]
      })
    }),
    NotificationsModule,
    UserProfilesModule,
    FinancialProfilesModule,
    FinancialDiagnosticModule,
    FinancialSafetyModule,
    AuthModule,
    AccountsModule,
    ApiKeysModule,
    CategoriesModule,
    CategoryRulesModule,
    AuditModule,
    TransactionsModule,
    BillsModule,
    EmisModule,
    AssetsModule,
    AssetFundingsModule,
    TransactionAssetFundingHookModule,
    ImportsModule,
    PortfolioImportsModule,
    ForecastingModule,
    ExportModule,
    RecurringModule,
    RecurringDetectionModule,
    SpendingChangeDetectionModule,
    TransactionReconciliationHookModule,
    ReceivablesModule,
    ReceivableTransactionReversalPolicyModule,
    NetWorthModule,
    ReportsModule,
    SpendingWarningsModule,
    ReviewInboxModule,
    SafetyBufferModule,
    GoalsModule,
    PendingTransactionsModule,
    BudgetsModule,
    DashboardModule,
    RetirementModule,
    OpenApiModule,
    LoggerModule.forRootAsync({
      inject: [RuntimeConfigService, LoggingContextService],
      useFactory: (config: RuntimeConfigService, context: LoggingContextService) => ({
        pinoHttp: [
          {
            level: config.env.LOG_LEVEL,
            base: { service: config.env.SERVICE_ROLE, sha: config.env.GIT_SHA },
            timestamp: pino.stdTimeFunctions.isoTime,
            formatters: { level: (label) => ({ level: label }) },
            redact: {
              paths: [...PINO_REDACT_PATHS],
              censor: "[REDACTED]"
            },
            serializers: {
              req(request: Request) {
                const serialized = pino.stdSerializers.req(request);
                const url = request.originalUrl ?? request.url;
                if (url.includes("/v1/category-recommendations")) {
                  return { ...serialized, body: undefined };
                }
                return serialized;
              }
            },
            autoLogging: {
              ignore: (request) =>
                request.url === "/api/healthz" ||
                request.url === "/api/readyz" ||
                request.url === "/api/v1/metrics"
            },
            mixin: () => context.get() ?? {},
            genReqId: (request, response) => {
              const id = resolveRequestId(request.headers["x-request-id"]);
              response.setHeader("x-request-id", id);
              return id;
            }
          },
          createPinoDestination({
            logLevel: config.env.LOG_LEVEL,
            logPretty: config.env.LOG_PRETTY,
            seqUrl: config.env.SEQ_URL,
            seqApiKey: config.env.SEQ_API_KEY
          })
        ]
      })
    }),
    HealthModule
  ],
  controllers: [MetricsController],
  providers: [
    // AuthGuard MUST precede ThrottlerGuard so request.authUser is populated for per-user rate limits.
    { provide: APP_GUARD, useExisting: AuthGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: ResponseBodyLoggingInterceptor }
  ]
})
export class AppModule {}
