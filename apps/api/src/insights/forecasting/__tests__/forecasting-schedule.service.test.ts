import { describe, expect, it, vi } from "vitest";

import { focusedTestDouble } from "../../../test/mock-drizzle.js";
import { ForecastingScheduleService } from "../forecasting-schedule.service.js";

describe("ForecastingScheduleService", () => {
  it("does nothing when SERVICE_ROLE is api", async () => {
    const config = { env: { SERVICE_ROLE: "api" as const } };
    const repository = { systemFindUsersNeedingForecast: vi.fn() };
    const queue = { enqueue: vi.fn() };
    const logger = { log: vi.fn(), error: vi.fn() };
    const scheduler = { run: vi.fn() };
    const service = new ForecastingScheduleService(
      focusedTestDouble(config),
      focusedTestDouble(repository),
      focusedTestDouble(queue),
      focusedTestDouble(logger),
      focusedTestDouble(scheduler)
    );

    await service.enqueueDaily();

    expect(scheduler.run).not.toHaveBeenCalled();
    expect(repository.systemFindUsersNeedingForecast).not.toHaveBeenCalled();
    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("enqueues every user needing a forecast when SERVICE_ROLE is worker", async () => {
    const config = { env: { SERVICE_ROLE: "worker" as const } };
    const repository = {
      systemFindUsersNeedingForecast: vi.fn().mockResolvedValue(["user-1", "user-2"])
    };
    const queue = { enqueue: vi.fn().mockResolvedValue(undefined) };
    const logger = { log: vi.fn(), error: vi.fn() };
    const scheduler = {
      run: vi.fn(async (_job: string, _cadence: string, task: () => Promise<number>) => {
        await task();
        return true;
      })
    };
    const service = new ForecastingScheduleService(
      focusedTestDouble(config),
      focusedTestDouble(repository),
      focusedTestDouble(queue),
      focusedTestDouble(logger),
      focusedTestDouble(scheduler)
    );

    await service.enqueueDaily();

    expect(scheduler.run).toHaveBeenCalledWith(
      "forecasting.enqueue_daily",
      "daily",
      expect.any(Function)
    );
    expect(queue.enqueue).toHaveBeenCalledTimes(2);
  });

  it("rethrows when enqueueing fails", async () => {
    const config = { env: { SERVICE_ROLE: "worker" as const } };
    const repository = {
      systemFindUsersNeedingForecast: vi.fn().mockRejectedValue(new Error("db unavailable"))
    };
    const queue = { enqueue: vi.fn() };
    const logger = { log: vi.fn(), error: vi.fn() };
    const service = new ForecastingScheduleService(
      focusedTestDouble(config),
      focusedTestDouble(repository),
      focusedTestDouble(queue),
      focusedTestDouble(logger)
    );

    await expect(service.enqueueDaily()).rejects.toThrow("db unavailable");
  });
});
