"use client";

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { AccountSchema, type Account, type UpdateAccount } from "@treasury-ops/shared";
import { useState } from "react";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";
import { generateRequestId } from "@/lib/request-id";

type UpdateAccountVariables = Readonly<{
  accountId: string;
  input: UpdateAccount;
}>;

export function useUpdateAccount(): UseMutationResult<Account, Error, UpdateAccountVariables> {
  const queryClient = useQueryClient();
  const [idempotencyKey, setIdempotencyKey] = useState(generateRequestId);
  return useMutation({
    mutationFn: async ({ accountId, input }): Promise<Account> => {
      try {
        const result = await apiClient.PATCH("/v1/accounts/{accountId}", {
          params: {
            path: { accountId },
            header: { "Idempotency-Key": idempotencyKey }
          },
          body: { name: input.name }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = AccountSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    onSuccess: () => {
      setIdempotencyKey(generateRequestId());
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.accounts() }),
        queryClient.invalidateQueries({ queryKey: qk.transactionLists() }),
        queryClient.invalidateQueries({ queryKey: qk.netWorth() })
      ]);
    }
  });
}
