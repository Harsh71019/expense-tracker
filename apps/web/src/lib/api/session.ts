import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { z } from "zod";

import { debug } from "../debug";
import { generateRequestId } from "../request-id";
import { isMockApiEnabled, MOCK_USER_EMAIL, MOCK_USER_ID } from "../../mocks/enabled";
import { getApiBaseUrl } from "./base-url";

const SessionResponseSchema = z
  .object({
    user: z.object({
      id: z.string(),
      email: z.string(),
      name: z.string().optional(),
      emailVerified: z.boolean().optional(),
      createdAt: z.coerce.date().optional()
    }),
    session: z
      .object({
        id: z.string(),
        token: z.string()
      })
      .optional()
  })
  .nullable();

export type ServerSession = z.infer<typeof SessionResponseSchema>;

export const getSession = cache(async (): Promise<ServerSession> => {
  if (isMockApiEnabled) {
    return {
      user: {
        id: MOCK_USER_ID,
        email: MOCK_USER_EMAIL,
        name: "TreasuryOps User",
        emailVerified: true,
        createdAt: new Date("2026-01-01T00:00:00.000Z")
      },
      session: {
        id: "mock-session-1",
        token: "mock-session-token"
      }
    };
  }

  const cookieStore = await cookies();
  const reqId = generateRequestId();

  try {
    const response = await fetch(`${getApiBaseUrl()}/auth/get-session`, {
      headers: { cookie: cookieStore.toString(), "x-request-id": reqId },
      credentials: "include",
      cache: "no-store"
    });
    debug.api(`get-session ${response.status} reqId=${reqId}`);

    if (!response.ok) {
      return null;
    }

    const body: unknown = await response.json();
    const result = SessionResponseSchema.safeParse(body);
    return result.success ? result.data : null;
  } catch (error) {
    debug.api(`get-session failed reqId=${reqId}`, error);
    return null;
  }
});
