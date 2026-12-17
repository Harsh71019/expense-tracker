import { HttpResponse, http, type HttpHandler } from "msw";

import { MOCK_USER_EMAIL, MOCK_USER_ID } from "../enabled";

export function authHandlers(baseUrl: string): HttpHandler[] {
  let sessions = [
    {
      id: "mock-session-1",
      token: "mock-session-token",
      userId: MOCK_USER_ID,
      ipAddress: "127.0.0.1",
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      createdAt: "2026-12-10T09:00:00.000Z",
      updatedAt: "2026-12-17T12:00:00.000Z",
      expiresAt: "2027-01-10T09:00:00.000Z"
    },
    {
      id: "mock-session-2",
      token: "mock-session-mobile",
      userId: MOCK_USER_ID,
      ipAddress: "192.168.0.42",
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      createdAt: "2026-12-14T18:30:00.000Z",
      updatedAt: "2026-12-16T20:15:00.000Z",
      expiresAt: "2027-01-14T18:30:00.000Z"
    }
  ];

  return [
    http.post(`${baseUrl}/auth/sign-in/email`, () =>
      HttpResponse.json({
        redirect: false,
        token: "mock-session-token",
        user: {
          id: MOCK_USER_ID,
          email: MOCK_USER_EMAIL,
          name: "TreasuryOps User",
          emailVerified: true,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z"
        }
      })
    ),
    http.post(`${baseUrl}/auth/sign-out`, () => HttpResponse.json({ success: true })),
    http.get(`${baseUrl}/auth/list-sessions`, () => HttpResponse.json(sessions)),
    http.post(`${baseUrl}/auth/revoke-session`, async ({ request }) => {
      const body: unknown = await request.json();
      if (
        typeof body === "object" &&
        body !== null &&
        "token" in body &&
        typeof body.token === "string"
      ) {
        sessions = sessions.filter((item) => item.token !== body.token);
      }
      return HttpResponse.json({ status: true });
    }),
    http.post(`${baseUrl}/auth/revoke-other-sessions`, () => {
      sessions = sessions.filter((item) => item.token === "mock-session-token");
      return HttpResponse.json({ status: true });
    }),
    http.post(`${baseUrl}/auth/change-password`, () => HttpResponse.json({ status: true }))
  ];
}
