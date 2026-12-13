import { describe, expect, it, vi } from "vitest";

import { createMockConfig } from "../../test/mock-config.js";
import { focusedTestDouble } from "../../test/mock-drizzle.js";
import { NotificationCleanupCron } from "../notification-cleanup.cron.js";

describe("NotificationCleanupCron", () => {
  it("does nothing when SERVICE_ROLE is api", async () => {
    const outbox = { systemDeleteTerminalBefore: vi.fn() };
    const scheduler = { run: vi.fn() };
    const cron = new NotificationCleanupCron(
      createMockConfig("api"),
      focusedTestDouble(outbox),
      focusedTestDouble(scheduler)
    );

    await cron.pruneTerminal();

    expect(scheduler.run).not.toHaveBeenCalled();
    expect(outbox.systemDeleteTerminalBefore).not.toHaveBeenCalled();
  });

  it("prunes terminal outbox rows via ScheduledRunCoordinator when SERVICE_ROLE is worker", async () => {
    const outbox = { systemDeleteTerminalBefore: vi.fn().mockResolvedValue(12) };
    const scheduler = {
      run: vi.fn(async (_job: string, _cadence: string, task: () => Promise<number>) => {
        const count = await task();
        expect(count).toBe(12);
        return true;
      })
    };
    const cron = new NotificationCleanupCron(
      createMockConfig("worker"),
      focusedTestDouble(outbox),
      focusedTestDouble(scheduler)
    );

    await cron.pruneTerminal();

    expect(scheduler.run).toHaveBeenCalledWith(
      "notifications.cleanup",
      "daily",
      expect.any(Function)
    );
    expect(outbox.systemDeleteTerminalBefore).toHaveBeenCalledWith(expect.any(Date));
  });
});
