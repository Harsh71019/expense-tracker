import { describe, expect, it, vi } from "vitest";
import { ExportController } from "../export.controller.js";
import { ExportService } from "../export.service.js";

describe("ExportService.preview", () => {
  it("delegates preview aggregation directly to TransactionRepository.summarizePosted", async () => {
    const expected = {
      rowCount: 2,
      earliestOccurredAt: new Date("2026-07-05T10:00:00.000Z"),
      latestOccurredAt: new Date("2026-07-10T10:00:00.000Z"),
      totalInflowMinor: 500_000,
      totalOutflowMinor: 120_000
    };
    const mockTxns = {
      summarizePosted: vi.fn().mockResolvedValue(expected),
      findMany: vi.fn(),
      findManyPosted: vi.fn()
    };

    const service = new ExportService(
      // @ts-expect-error mock repos
      mockTxns,
      {},
      {}
    );

    const query = { q: "salary" };
    const preview = await service.preview("u1", query);
    expect(preview).toEqual(expected);
    expect(mockTxns.summarizePosted).toHaveBeenCalledWith("u1", query);
    expect(mockTxns.findMany).not.toHaveBeenCalled();
    expect(mockTxns.findManyPosted).not.toHaveBeenCalled();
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
