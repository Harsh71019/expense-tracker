import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { toNodeHandler } from "better-auth/node";
import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { Logger } from "nestjs-pino";

import { AppModule } from "./app.module.js";
import { AuthService } from "./auth/auth.service.js";
import { requireSession } from "./auth/require-session.middleware.js";
import { BillStatementsQueue } from "./bills/bill-statements.queue.js";
import { RuntimeConfigService } from "./common/config/runtime-config.service.js";
import { ProblemJsonFilter } from "./common/errors/problem-json.filter.js";
import { JSON_BODY_LIMIT_BYTES } from "./common/http/request-limits.js";
import { ImportsQueue } from "./imports/imports.queue.js";
import { ForecastingQueue } from "./insights/forecasting/forecasting.queue.js";
import { NotificationsQueue } from "./notifications/notifications.queue.js";
import { PortfolioImportsQueue } from "./portfolio-imports/portfolio-import.queue.js";
import { RecurringDetectionQueue } from "./recurring-detection/recurring-detection.queue.js";
import { SpendingChangeDetectionQueue } from "./spending-change-detection/spending-change-detection.queue.js";
import { SpendingWarningsQueue } from "./spending-warnings/spending-warnings.queue.js";

const BULL_BOARD_BASE_PATH = "/api/admin/queues";

/**
 * Builds the production HTTP composition without binding a port. Keeping
 * middleware, Better Auth, Bull Board, filters, CORS, and global prefixes in
 * one factory lets e2e tests exercise the exact app that main.ts starts.
 */
export async function createHttpApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true, bodyParser: false });
  app.useLogger(app.get(Logger));
  const config = app.get(RuntimeConfigService);
  const auth = app.get(AuthService);
  const httpAdapter = app.getHttpAdapter().getInstance();
  httpAdapter.set("trust proxy", 1);

  // Security headers, CORS, and cookies run before raw Express mounts (/api/auth/*, Bull Board)
  // so auth endpoints get CORS/Helmet protection. express.json() stays after /api/auth/* because
  // Better Auth's toNodeHandler parses its own request stream.
  app.enableCors({
    origin: config.trustedOrigins(),
    credentials: true
  });
  app.use(helmet());
  app.use(cookieParser());
  httpAdapter.all("/api/auth/*any", toNodeHandler(auth.auth));

  const bullBoardServerAdapter = new ExpressAdapter();
  bullBoardServerAdapter.setBasePath(BULL_BOARD_BASE_PATH);
  createBullBoard({
    queues: [
      new BullMQAdapter(app.get(ImportsQueue).getQueue()),
      new BullMQAdapter(app.get(BillStatementsQueue).getQueue()),
      new BullMQAdapter(app.get(NotificationsQueue).getQueue()),
      new BullMQAdapter(app.get(SpendingWarningsQueue).getQueue()),
      new BullMQAdapter(app.get(RecurringDetectionQueue).getQueue()),
      new BullMQAdapter(app.get(SpendingChangeDetectionQueue).getQueue()),
      new BullMQAdapter(app.get(PortfolioImportsQueue).getQueue()),
      new BullMQAdapter(app.get(ForecastingQueue).getQueue())
    ],
    serverAdapter: bullBoardServerAdapter
  });
  httpAdapter.use(
    BULL_BOARD_BASE_PATH,
    requireSession(auth),
    (_req: express.Request, res: express.Response, next: express.NextFunction) => {
      // Bull Board's bundled UI uses inline scripts/styles; relax CSP only for this path
      // while keeping all other Helmet headers (X-Frame-Options, HSTS, nosniff).
      res.removeHeader("Content-Security-Policy");
      next();
    },
    bullBoardServerAdapter.getRouter()
  );

  app.useGlobalFilters(new ProblemJsonFilter(app.get(Logger)));
  app.setGlobalPrefix("api");
  // Default financial API responses to no-store so shared proxies/browsers don't cache sensitive data.
  httpAdapter.use(
    "/api/v1",
    (_req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (res.getHeader("Cache-Control") === undefined) {
        res.setHeader("Cache-Control", "no-store");
      }
      next();
    }
  );
  app.use(express.json({ limit: JSON_BODY_LIMIT_BYTES }));
  return app;
}
