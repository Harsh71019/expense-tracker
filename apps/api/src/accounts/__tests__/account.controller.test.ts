import { describe, expect, it, vi } from "vitest";
import { AccountController } from "../account.controller.js";
import type { AuthenticatedUser } from "../../auth/auth.guard.js";

describe("AccountController", () => {
  const user: AuthenticatedUser = { id: "user-1" };

  it("calls create on the account service with validated input", async () => {
    const mockCreatedAccount = {
      id: "acc-1",
      userId: "user-1",
      name: "Cash",
      type: "cash" as const,
      currency: "INR" as const,
      openingBalanceMinor: 5000,
      balanceMinor: 5000,
      isArchived: false,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const mockService = {
      create: vi.fn().mockResolvedValue(mockCreatedAccount),
      list: vi.fn(),
      archive: vi.fn()
    };

    // @ts-expect-error - mock AccountService for unit testing
    const controller = new AccountController(mockService);
    const body = { name: "Cash", type: "cash", openingBalanceMinor: 5000 };
    const result = await controller.create(user, body);

    expect(result).toEqual(mockCreatedAccount);
    expect(mockService.create).toHaveBeenCalledWith("user-1", {
      name: "Cash",
      type: "cash",
      openingBalanceMinor: 5000
    });
  });

  it("calls list on the account service and returns active accounts list", async () => {
    const mockService = {
      create: vi.fn(),
      list: vi.fn().mockResolvedValue([]),
      archive: vi.fn()
    };

    // @ts-expect-error - mock AccountService for unit testing
    const controller = new AccountController(mockService);
    const result = await controller.list(user);

    expect(result).toEqual([]);
    expect(mockService.list).toHaveBeenCalledWith("user-1");
  });

  it("returns one account and account-scoped insights with validated input", async () => {
    const accountId = "3fa85f64-5717-4562-b3fc-2c963f66beef";
    const account = { id: accountId, name: "Savings" };
    const insights = { range: "90d" };
    const mockService = {
      get: vi.fn().mockResolvedValue(account),
      getInsights: vi.fn().mockResolvedValue(insights)
    };

    // @ts-expect-error - focused AccountService mock for unit testing
    const controller = new AccountController(mockService);

    await expect(controller.get(user, accountId)).resolves.toBe(account);
    await expect(controller.insights(user, accountId, { range: "90d" })).resolves.toBe(insights);
    expect(mockService.get).toHaveBeenCalledWith("user-1", accountId);
    expect(mockService.getInsights).toHaveBeenCalledWith("user-1", accountId, "90d");
    expect(() => controller.insights(user, accountId, { range: "7d" })).toThrow();
  });

  it("calls archive on the account service", async () => {
    const mockService = {
      create: vi.fn(),
      list: vi.fn(),
      archive: vi.fn().mockResolvedValue(undefined)
    };

    // @ts-expect-error - mock AccountService for unit testing
    const controller = new AccountController(mockService);
    await controller.archive(user, "3fa85f64-5717-4562-b3fc-2c963f66beef");

    expect(mockService.archive).toHaveBeenCalledWith(
      "user-1",
      "3fa85f64-5717-4562-b3fc-2c963f66beef"
    );
  });

  it("uses replay-aware mutations and requires an idempotency key", async () => {
    const account = {
      id: "3fa85f64-5717-4562-b3fc-2c963f66beef",
      userId: "user-1",
      name: "Cash",
      type: "cash" as const,
      currency: "INR" as const,
      openingBalanceMinor: 0,
      balanceMinor: 0,
      isArchived: false,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    const mockService = { create: vi.fn(), list: vi.fn(), archive: vi.fn() };
    const mockMutations = {
      create: vi.fn().mockResolvedValue({ result: account, replayed: true }),
      archive: vi.fn().mockResolvedValue({ result: null, replayed: true })
    };
    // @ts-expect-error - mock services for unit testing
    const controller = new AccountController(mockService, mockMutations);
    const response = { status: vi.fn(), setHeader: vi.fn() };
    response.status.mockReturnValue(response);

    await controller.create(
      user,
      { name: "Cash", type: "cash", openingBalanceMinor: 0 },
      "17171717-aaaa-4171-8171-171717171717",
      // @ts-expect-error - mock Response for unit testing
      response
    );
    await controller.archive(
      user,
      account.id,
      "18181818-aaaa-4181-8181-181818181818",
      // @ts-expect-error - mock Response for unit testing
      response
    );

    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.setHeader).toHaveBeenCalledWith("Idempotency-Replayed", "true");
    await expect(
      controller.create(
        user,
        { name: "Cash", type: "cash", openingBalanceMinor: 0 },
        undefined,
        // @ts-expect-error - mock Response for unit testing
        response
      )
    ).rejects.toThrow();
  });

  it("returns accounts overview with parsed range and includeArchived query", async () => {
    const overview = { range: "90d", accounts: [] };
    const mockService = {
      getOverview: vi.fn().mockResolvedValue(overview)
    };
    // @ts-expect-error - focused AccountService mock for unit testing
    const controller = new AccountController(mockService);

    await expect(
      controller.overview(user, { range: "90d", includeArchived: "true" })
    ).resolves.toBe(overview);
    expect(mockService.getOverview).toHaveBeenCalledWith("user-1", {
      range: "90d",
      includeArchived: true
    });
    expect(() => controller.overview(user, { range: "7d" })).toThrow();
  });

  it("updates an account name via service or replay-aware mutations", async () => {
    const accountId = "3fa85f64-5717-4562-b3fc-2c963f66beef";
    const updated = { id: accountId, name: "Primary Savings" };
    const mockService = { update: vi.fn().mockResolvedValue(updated) };
    // @ts-expect-error - focused AccountService mock for unit testing
    const controller = new AccountController(mockService);

    await expect(controller.update(user, accountId, { name: "  Primary Savings  " })).resolves.toBe(
      updated
    );
    expect(mockService.update).toHaveBeenCalledWith("user-1", accountId, {
      name: "Primary Savings"
    });

    const mockMutations = {
      update: vi.fn().mockResolvedValue({ result: updated, replayed: true })
    };
    const response = { setHeader: vi.fn() };
    // @ts-expect-error - focused mocks for unit testing
    const idempotentController = new AccountController(mockService, mockMutations);
    await expect(
      idempotentController.update(
        user,
        accountId,
        { name: "Primary Savings" },
        "19191919-aaaa-4191-8191-191919191919",
        // @ts-expect-error - mock Response for unit testing
        response
      )
    ).resolves.toBe(updated);
    expect(response.setHeader).toHaveBeenCalledWith("Idempotency-Replayed", "true");
  });
});
