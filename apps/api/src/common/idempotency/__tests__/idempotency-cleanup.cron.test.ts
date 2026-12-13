import { describe, expect, it, vi } from "vitest";

import { createMockConfig } from "../../../test/mock-config.js";
import { focusedTestDouble } from "../../../test/mock-drizzle.js";
import { IdempotencyCleanupCron } from "../idempotency-cleanup.cron.js";

describe("IdempotencyCleanupCron", () => {
  it("does nothing when SERVICE_ROLE is api", async () => {
    const records = { systemDeleteExpired: vi.fn() };
    const scheduler = { run: vi.fn() };
    const cron = new IdempotencyCleanupCron(
      createMockConfig("api"),
      focusedTestDouble(records),
      focusedTestDouble(scheduler)
    );

    await cron.pruneExpired();

    expect(scheduler.run).not.toHaveBeenCalled();
    expect(records.systemDeleteExpired).not.toHaveBeenCalled();
  });

  it("prunes expired records via ScheduledRunCoordinator when SERVICE_ROLE is worker", async () => {
    const records = { systemDeleteExpired: vi.fn().mockResolvedValue(42) };
    const scheduler = {
      run: vi.fn(async (_job: string, _cadence: string, task: () => Promise<number>) => {
        const count = await task();
        expect(count).toBe(42);
        return true;
      })
    };
    const cron = new IdempotencyCleanupCron(
      createMockConfig("worker"),
      focusedTestDouble(records),
      focusedTestDouble(scheduler)
    );

    await cron.pruneExpired();

    expect(scheduler.run).toHaveBeenCalledWith(
      "idempotency.cleanup",
      "daily",
      expect.any(Function)
    );
    expect(records.systemDeleteExpired).toHaveBeenCalledWith(expect.any(Date));
  });
});
