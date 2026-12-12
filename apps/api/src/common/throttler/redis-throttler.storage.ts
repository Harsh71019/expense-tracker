import { Inject, Injectable, Optional } from "@nestjs/common";
import type { ThrottlerStorage } from "@nestjs/throttler";
import { Logger } from "nestjs-pino";

import { RedisService } from "../redis/redis.service.js";

const keyPrefix = "treasury-ops:throttle:";

type ThrottlerStorageRecord = Readonly<{
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
}>;

/** Redis-backed ThrottlerStorage so rate-limit state survives API restarts/redeploys. */
@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  constructor(
    private readonly redis: RedisService,
    @Optional() @Inject(Logger) private readonly logger?: Pick<Logger, "warn">
  ) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string
  ): Promise<ThrottlerStorageRecord> {
    try {
      const result = await this.redis.rateLimit(
        `${keyPrefix}${throttlerName}:${key}`,
        ttl,
        limit,
        blockDuration
      );

      return {
        totalHits: result.totalHits,
        timeToExpire: result.timeToExpireSeconds,
        isBlocked: result.isBlocked,
        timeToBlockExpire: result.timeToBlockExpireSeconds
      };
    } catch (error: unknown) {
      // Fail open on transient Redis outages rather than returning 500 on every API request.
      this.logger?.warn(
        { event: "throttler.redis_error", throttlerName, err: error },
        "rate limiter failed open due to redis error"
      );
      return {
        totalHits: 1,
        timeToExpire: Math.ceil(ttl / 1_000),
        isBlocked: false,
        timeToBlockExpire: 0
      };
    }
  }
}
