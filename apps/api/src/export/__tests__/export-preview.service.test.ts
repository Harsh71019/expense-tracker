import { describe, expect, it, vi } from "vitest";
import { ExportController } from "../export.controller.js";
import { ExportService } from "../export.service.js";

describe("ExportService.preview", () => {
  it("summarizes row count, date span, and inflow/outflow totals without downloading CSV", async () => {
    const mockTxns = {
      findMany: vi.fn().mockResolvedValue({
        items: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            userId: "u1",
            accountId: "22222222-2222-4222-8222-222222222222",
            type: "income",
            status: "posted",
            amountMinor: 500_000,
            occurredAt: new Date("2026-07-05T10:00:00.000Z"),
            description: "Salary",
            tags: [],
            source: "manual",
            createdAt: new Date(),
            updatedAt: new Date()
          },
          {
            id: "11111111-1111-4111-8111-111111111112",
            userId: "u1",
            accountId: "22222222-2222-4222-8222-222222222222",
            type: "expense",
            status: "posted",
            amountMinor: 120_000,
            occurredAt: new Date("2026-07-10T10:00:00.000Z"),
            description: "Groceries",
            tags: [],
            source: "manual",
            createdAt: new Date(),
            updatedAt: new Date()
          }
        ],
        pageInfo: { nextCursor: null, hasMore: false, limit: 100 }
      })
    };

    const service = new ExportService(
      // @ts-expect-error mock repos
      mockTxns,
      {},
      {}
    );

    const preview = await service.preview("u1", {});
    expect(preview.rowCount).toBe(2);
    expect(preview.totalInflowMinor).toBe(500_000);
    expect(preview.totalOutflowMinor).toBe(120_000);
    expect(preview.earliestOccurredAt).toEqual(new Date("2026-07-05T10:00:00.000Z"));
    expect(preview.latestOccurredAt).toEqual(new Date("2026-07-10T10:00:00.000Z"));
  });

  it("delegates GET /v1/export/preview", async () => {
    const mockService = { preview: vi.fn().mockResolvedValue({ rowCount: 3 }) };
    const controller = new ExportController(
      // @ts-expect-error mock service
      mockService
    );

    const res = await controller.preview({ id: "u1" }, {});
    expect(res).toEqual({ rowCount: 3 });
  });
});
