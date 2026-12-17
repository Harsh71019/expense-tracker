import { Inject, Injectable } from "@nestjs/common";
import {
  ProfileActivityPageSchema,
  ProfileOverviewSchema,
  type ListProfileActivityQuery,
  type ProfileActivityPage,
  type ProfileOverview
} from "@treasury-ops/shared";
import { and, count, desc, eq, gt, isNull, lt, max, or } from "drizzle-orm";
import { z } from "zod";

import { apikey } from "../common/db/auth-schema.js";
import { DATABASE_CONNECTION } from "../common/db/db.module.js";
import type { DrizzleDb } from "../common/db/db.module.js";
import {
  accounts,
  auditLog,
  financialProfiles,
  financialReserveSources,
  protectionSnapshots,
  recurringRules,
  transactions
} from "../common/db/schema/index.js";
import { decodeCursorPayload, encodeCursorPayload } from "../common/pagination/cursor.js";

const ActivityCursorSchema = z.object({
  at: z.string().datetime(),
  id: z.string().uuid()
});

const AuditMetaSchema = z.record(z.string(), z.unknown());

function parseAuditMeta(value: unknown): Record<string, unknown> | null {
  if (value === null || value === undefined) {
    return null;
  }
  const parsed = AuditMetaSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

@Injectable()
export class UserProfileOverviewRepository {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb) {}

  async getOverview(userId: string): Promise<ProfileOverview> {
    const now = new Date();
    const [
      accountRows,
      txnRows,
      recurringRows,
      apiKeyRows,
      incomeRows,
      protectionRows,
      reserveRows
    ] = await Promise.all([
      this.db
        .select({ total: count() })
        .from(accounts)
        .where(and(eq(accounts.userId, userId), eq(accounts.isArchived, false))),
      this.db
        .select({
          total: count(),
          lastTransactionAt: max(transactions.occurredAt)
        })
        .from(transactions)
        .where(and(eq(transactions.userId, userId), eq(transactions.status, "posted"))),
      this.db
        .select({ total: count() })
        .from(recurringRules)
        .where(and(eq(recurringRules.userId, userId), eq(recurringRules.isPaused, false))),
      this.db
        .select({ total: count() })
        .from(apikey)
        .where(
          and(
            eq(apikey.referenceId, userId),
            eq(apikey.enabled, true),
            or(isNull(apikey.expiresAt), gt(apikey.expiresAt, now))
          )
        ),
      this.db
        .select({ userId: financialProfiles.userId })
        .from(financialProfiles)
        .where(eq(financialProfiles.userId, userId))
        .limit(1),
      this.db
        .select({ id: protectionSnapshots.id })
        .from(protectionSnapshots)
        .where(eq(protectionSnapshots.userId, userId))
        .limit(1),
      this.db
        .select({ id: financialReserveSources.id })
        .from(financialReserveSources)
        .where(
          and(
            eq(financialReserveSources.userId, userId),
            isNull(financialReserveSources.supersededAt),
            eq(financialReserveSources.isIncluded, true)
          )
        )
        .limit(1)
    ]);

    const activeApiKeyCount = Number(apiKeyRows[0]?.total ?? 0);

    return ProfileOverviewSchema.parse({
      accountCount: Number(accountRows[0]?.total ?? 0),
      transactionCount: Number(txnRows[0]?.total ?? 0),
      activeRecurringCount: Number(recurringRows[0]?.total ?? 0),
      activeApiKeyCount,
      lastTransactionAt: txnRows[0]?.lastTransactionAt ?? null,
      setup: {
        hasIncomeProfile: incomeRows.length > 0,
        hasProtectionProfile: protectionRows.length > 0,
        hasEmergencyReserves: reserveRows.length > 0,
        hasApiKeys: activeApiKeyCount > 0
      }
    });
  }

  async listActivity(
    userId: string,
    query: ListProfileActivityQuery
  ): Promise<ProfileActivityPage> {
    const conditions = [eq(auditLog.userId, userId)];

    if (query.cursor !== undefined) {
      const decoded = decodeCursorPayload(query.cursor, ActivityCursorSchema);
      const cursorAt = new Date(decoded.at);
      const cursorCondition = or(
        lt(auditLog.at, cursorAt),
        and(eq(auditLog.at, cursorAt), lt(auditLog.id, decoded.id))
      );
      if (cursorCondition !== undefined) {
        conditions.push(cursorCondition);
      }
    }

    const rows = await this.db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        entityId: auditLog.entityId,
        at: auditLog.at,
        meta: auditLog.meta
      })
      .from(auditLog)
      .where(and(...conditions))
      .orderBy(desc(auditLog.at), desc(auditLog.id))
      .limit(query.limit + 1);

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const lastRow = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && lastRow !== undefined
        ? encodeCursorPayload({ at: lastRow.at.toISOString(), id: lastRow.id })
        : null;

    return ProfileActivityPageSchema.parse({
      items: pageRows.map((row) => ({
        id: row.id,
        action: row.action,
        entityId: row.entityId,
        at: row.at,
        meta: parseAuditMeta(row.meta)
      })),
      pageInfo: {
        nextCursor,
        hasMore,
        limit: query.limit
      }
    });
  }
}
