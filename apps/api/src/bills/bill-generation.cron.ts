import { Inject, Injectable, Optional } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { addUtcCalendarDays, computeCreditCardCycle, type Account } from "@treasury-ops/shared";
import { Logger } from "nestjs-pino";

import { AccountRepository } from "../accounts/account.repository.js";
import { AuditRepository } from "../audit/audit.repository.js";
import { RuntimeConfigService } from "../common/config/runtime-config.service.js";
import { DATABASE_CONNECTION } from "../common/db/db.module.js";
import type { DrizzleDb } from "../common/db/db.module.js";
import { withTxn } from "../common/db/db-txn.js";
import { LogEvent } from "../common/logging/events.js";
import { NtfyOpsNotifierService } from "../common/observability/ntfy-ops-notifier.service.js";
import {
  runScheduled,
  ScheduledRunCoordinator
} from "../common/scheduler/scheduled-run.coordinator.js";
import { toISTCalendarDate } from "../common/time/ist.js";
import { parseExplicitDate } from "../common/time/parse-date.js";
import { TransactionRepository } from "../transactions/transaction.repository.js";
import { CreditCardBillRepository } from "./credit-card-bill.repository.js";

type BillGenerationLogger = Pick<Logger, "log" | "error">;

@Injectable()
export class BillGenerationCron {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb,
    private readonly config: RuntimeConfigService,
    private readonly accounts: AccountRepository,
    private readonly bills: CreditCardBillRepository,
    private readonly transactions: TransactionRepository,
    private readonly audit: AuditRepository,
    @Inject(NtfyOpsNotifierService) private readonly ntfy: Pick<NtfyOpsNotifierService, "notify">,
    @Inject(Logger) private readonly logger: BillGenerationLogger,
    @Optional() private readonly scheduler?: ScheduledRunCoordinator
  ) {}

  @Cron("15 1 * * *", { timeZone: "Asia/Kolkata" })
  async generate(): Promise<void> {
    if (this.config.env.SERVICE_ROLE !== "worker") return;
    await runScheduled(this.scheduler, "bills.generate", "daily", async () => {
      const today = parseExplicitDate(toISTCalendarDate(new Date()), "YYYY-MM-DD");
      const dueCards = await this.accounts.findDueCreditCards(today);
      let failedCount = 0;
      for (const account of dueCards) {
        await this.generateOne(account).catch((error: unknown) => {
          failedCount += 1;
          this.logger.error(
            { event: LogEvent.CreditCardBillGenerationFailed, accountId: account.id, err: error },
            "credit-card bill generation failed"
          );
        });
      }
      const succeededCount = dueCards.length - failedCount;
      if (failedCount > 0) {
        await this.ntfy.notify({
          title: "❌ bills.generate had failures",
          message: `${succeededCount} generated, ${failedCount} failed of ${dueCards.length} due`,
          priority: "high",
          tags: ["rotating_light"]
        });
      } else if (this.scheduler === undefined) {
        await this.ntfy.notify({
          title: "✅ bills.generate",
          message: `${succeededCount} bill(s) generated of ${dueCards.length} due`,
          tags: ["white_check_mark"]
        });
      }
      return succeededCount;
    });
  }

  async generateOne(account: Account): Promise<void> {
    const config = account.creditCardConfig;
    if (account.type !== "credit_card" || config === undefined) return;
    const cycle = computeCreditCardCycle(
      config.statementDay,
      config.dueDay,
      config.nextStatementAt
    );
    const created = await withTxn(this.db, async (tx) => {
      const claimed = await this.accounts.claimStatementCycle(
        account.userId,
        account.id,
        config.nextStatementAt,
        cycle.nextStatementAt,
        tx
      );
      if (!claimed) return null;
      const amountDueMinor = await this.transactions.summarizeBillableCycle(
        account.userId,
        account.id,
        cycle.cycleStart,
        addUtcCalendarDays(cycle.cycleEnd, 1),
        tx
      );
      const bill = await this.bills.create(
        account.userId,
        {
          accountId: account.id,
          cycleStart: cycle.cycleStart,
          cycleEnd: cycle.cycleEnd,
          dueDate: cycle.dueDate,
          amountDueMinor
        },
        tx
      );
      await this.audit.record(account.userId, "credit-card.bill.generate", bill.id, tx, {
        accountId: account.id,
        cycleEnd: cycle.cycleEnd.toISOString()
      });
      return bill;
    });
    if (created === null) return;
    this.logger.log(
      {
        event: LogEvent.CreditCardBillGenerated,
        billId: created.id,
        accountId: created.accountId
      },
      "credit-card bill generated"
    );
  }
}
