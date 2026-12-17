"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult
} from "@tanstack/react-query";
import { z } from "zod";

import { authClient } from "@/lib/auth/client";
import { qk } from "@/lib/query/keys";

export const ActiveSessionSchema = z.object({
  id: z.string().min(1),
  token: z.string().min(1),
  ipAddress: z.string().nullable().optional(),
  userAgent: z.string().nullable().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  expiresAt: z.coerce.date()
});

export type ActiveSession = z.infer<typeof ActiveSessionSchema>;

const ActiveSessionListSchema = z.array(ActiveSessionSchema);

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
  revokeOtherSessions: boolean;
}

export function useSessions(): UseQueryResult<readonly ActiveSession[], Error> {
  return useQuery({
    queryKey: qk.profileSessions(),
    queryFn: async (): Promise<readonly ActiveSession[]> => {
      const result = await authClient.listSessions();
      if (result.error !== null && result.error !== undefined) {
        throw new Error(result.error.message ?? "Could not load active sessions.");
      }
      const parsed = ActiveSessionListSchema.safeParse(result.data);
      if (!parsed.success) {
        throw new Error("Received an unexpected session list response.");
      }
      return parsed.data;
    }
  });
}

export function useRevokeSession(): UseMutationResult<void, Error, string> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (token): Promise<void> => {
      const result = await authClient.revokeSession({ token });
      if (result.error !== null && result.error !== undefined) {
        throw new Error(result.error.message ?? "Could not revoke session.");
      }
    },
    onSettled: async () => {
      await client.invalidateQueries({ queryKey: qk.profileSessions() });
    }
  });
}

export function useRevokeOtherSessions(): UseMutationResult<void, Error, void> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<void> => {
      const result = await authClient.revokeOtherSessions();
      if (result.error !== null && result.error !== undefined) {
        throw new Error(result.error.message ?? "Could not revoke other sessions.");
      }
    },
    onSettled: async () => {
      await client.invalidateQueries({ queryKey: qk.profileSessions() });
    }
  });
}

export function useChangePassword(): UseMutationResult<void, Error, ChangePasswordInput> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input): Promise<void> => {
      const result = await authClient.changePassword({
        currentPassword: input.currentPassword,
        newPassword: input.newPassword,
        revokeOtherSessions: input.revokeOtherSessions
      });
      if (result.error !== null && result.error !== undefined) {
        throw new Error(result.error.message ?? "Could not update password.");
      }
    },
    onSuccess: async (_data, variables) => {
      if (variables.revokeOtherSessions) {
        await client.invalidateQueries({ queryKey: qk.profileSessions() });
      }
    }
  });
}
