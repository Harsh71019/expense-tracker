import { Inject, Injectable } from "@nestjs/common";
import { Logger } from "nestjs-pino";

import { RuntimeConfigService } from "../config/runtime-config.service.js";
import { LogEvent } from "../logging/events.js";

export type NtfyPriority = "min" | "low" | "default" | "high" | "urgent";

export interface NtfyNotification {
  title: string;
  message: string;
  priority?: NtfyPriority;
  tags?: readonly string[];
}

/**
 * Best-effort push to ntfy (running on the shared home-lab container) for
 * operational signals — cron run outcomes, process boot. Unlike
 * notifications/ (the outbox-backed, at-least-once domain-notification
 * pipeline), this is fire-and-forget: a dropped ops ping isn't worth
 * durability machinery, and there's no money-writing transaction to hang it
 * off of. A no-op when NTFY_URL/NTFY_TOPIC aren't configured.
 */
const NTFY_TIMEOUT_MS = 5_000;

function encodeNtfyHeader(value: string): string {
  // Undici/Fetch requires ISO-8859-1 (ByteString) header values; ntfy natively
  // decodes RFC 2047 UTF-8 Base64 words for non-ASCII titles (such as emojis).
  if (/^[\x20-\x7E]*$/.test(value)) {
    return value;
  }
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

@Injectable()
export class NtfyOpsNotifierService {
  constructor(
    private readonly config: RuntimeConfigService,
    @Inject(Logger) private readonly logger: Pick<Logger, "error">
  ) {}

  async notify(notification: NtfyNotification): Promise<void> {
    const { NTFY_URL, NTFY_TOPIC } = this.config.env;
    if (NTFY_URL === undefined || NTFY_TOPIC === undefined) {
      return;
    }

    const headers: Record<string, string> = { Title: encodeNtfyHeader(notification.title) };
    if (notification.priority !== undefined) {
      headers.Priority = notification.priority;
    }
    if (notification.tags !== undefined && notification.tags.length > 0) {
      headers.Tags = notification.tags.join(",");
    }

    try {
      const response = await fetch(`${NTFY_URL}/${NTFY_TOPIC}`, {
        method: "POST",
        body: notification.message,
        headers,
        signal: AbortSignal.timeout(NTFY_TIMEOUT_MS)
      });
      if (!response.ok) {
        this.logger.error(
          { event: LogEvent.NtfyPushFailed, status: response.status, title: notification.title },
          "ntfy push failed"
        );
      }
    } catch (error) {
      this.logger.error(
        { event: LogEvent.NtfyPushFailed, err: error, title: notification.title },
        "ntfy push failed"
      );
    }
  }
}
