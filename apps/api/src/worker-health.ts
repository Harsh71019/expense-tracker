import { RuntimeConfigService } from "./common/config/runtime-config.service.js";
import { withDeadline } from "./common/process/deadline.js";
import { RedisService } from "./common/redis/redis.service.js";

async function checkWorkerHealth(): Promise<void> {
  const config = new RuntimeConfigService();
  const redis = new RedisService(config);
  try {
    const alive = await withDeadline(
      "Worker healthcheck",
      config.env.READINESS_TIMEOUT_MS,
      redis.hasWorkerHeartbeat()
    );
    process.exitCode = alive ? 0 : 1;
  } catch {
    process.exitCode = 1;
  } finally {
    await withDeadline(
      "Worker healthcheck cleanup",
      config.env.READINESS_TIMEOUT_MS,
      redis.onModuleDestroy()
    ).catch(() => undefined);
  }
}

void checkWorkerHealth();
