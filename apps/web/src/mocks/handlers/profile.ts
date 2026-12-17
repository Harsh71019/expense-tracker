import { UserProfileUpdateSchema } from "@treasury-ops/shared";
import type { HttpHandler } from "msw";

import { mockProblem } from "../data/problem";
import type { MockHttp, MockStore } from "./types";

export function profileHandlers(http: MockHttp, store: MockStore): HttpHandler[] {
  return [
    http.get("/v1/profile", ({ response }) => {
      return response(200).json(store.profile);
    }),
    http.patch("/v1/profile", async ({ request, response }) => {
      const parsed = UserProfileUpdateSchema.safeParse(await request.json());
      if (!parsed.success) {
        return response(422).json(
          mockProblem(
            422,
            "common.validation_failed",
            parsed.error.issues[0]?.message ?? "Invalid profile update"
          )
        );
      }
      store.profile = {
        ...store.profile,
        displayName: parsed.data.displayName,
        updatedAt: new Date().toISOString()
      };
      return response(200).json(store.profile);
    }),
    http.get("/v1/profile/overview", ({ response }) => {
      const activeAccounts = store.accounts.filter((item) => !item.isArchived);
      const postedTxns = store.transactions.filter((item) => item.status === "posted");
      const activeRecurring = store.recurringRules.filter((item) => !item.isPaused);
      const lastTransactionAt =
        postedTxns
          .map((item) => item.occurredAt)
          .sort()
          .at(-1) ?? null;

      return response(200).json({
        accountCount: activeAccounts.length,
        transactionCount: postedTxns.length,
        activeRecurringCount: activeRecurring.length,
        activeApiKeyCount: 1,
        lastTransactionAt,
        setup: {
          hasIncomeProfile: true,
          hasProtectionProfile: false,
          hasEmergencyReserves: true,
          hasApiKeys: true
        }
      });
    }),
    http.get("/v1/profile/activity", ({ response }) => {
      return response(200).json({
        items: [
          {
            id: "00000000-0000-4000-8000-000000000901",
            action: "profile.updated",
            entityId: store.profile.userId,
            at: store.profile.updatedAt,
            meta: { displayName: store.profile.displayName }
          }
        ],
        pageInfo: {
          nextCursor: null,
          hasMore: false,
          limit: 15
        }
      });
    })
  ];
}
