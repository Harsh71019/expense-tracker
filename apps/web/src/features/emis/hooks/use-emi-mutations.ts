"use client";

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import {
  EmiInstallmentMutationResultSchema,
  EmiPlanSchema,
  type CreateEmiInstallment,
  type CreateEmiPlan,
  type EmiInstallmentMutationResult,
  type EmiPlan,
  type UpdateEmiInstallment,
  type UpdateEmiPlan
} from "@treasury-ops/shared";
import { useState } from "react";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";
import { generateRequestId } from "@/lib/request-id";

type UpdateEmiPlanRequest = Readonly<{ emiId: string; body: UpdateEmiPlan }>;
type RecordInstallmentRequest = Readonly<{ emiId: string; body: CreateEmiInstallment }>;
type UpdateInstallmentRequest = Readonly<{
  emiId: string;
  installmentId: string;
  body: UpdateEmiInstallment;
}>;
type DeleteInstallmentRequest = Readonly<{ emiId: string; installmentId: string }>;

export function useCreateEmiPlan(): UseMutationResult<EmiPlan, Error, CreateEmiPlan> {
  const client = useQueryClient();
  const [key, setKey] = useState(generateRequestId);

  return useMutation({
    mutationFn: async (body): Promise<EmiPlan> => {
      try {
        const result = await apiClient.POST("/v1/emis", {
          body: {
            accountId: body.accountId,
            name: body.name,
            originalPrincipalMinor: body.originalPrincipalMinor,
            totalInstallments: body.totalInstallments,
            startDate: body.startDate.toISOString(),
            status: body.status,
            ...(body.merchantName === undefined ? {} : { merchantName: body.merchantName }),
            ...(body.interestRateBps === undefined
              ? {}
              : { interestRateBps: body.interestRateBps }),
            ...(body.expectedMonthlyPrincipalMinor === undefined
              ? {}
              : { expectedMonthlyPrincipalMinor: body.expectedMonthlyPrincipalMinor }),
            ...(body.expectedMonthlyInterestMinor === undefined
              ? {}
              : { expectedMonthlyInterestMinor: body.expectedMonthlyInterestMinor }),
            ...(body.firstInstallmentDate === undefined
              ? {}
              : { firstInstallmentDate: body.firstInstallmentDate.toISOString() }),
            ...(body.billingDay === undefined ? {} : { billingDay: body.billingDay }),
            ...(body.purchaseTransactionId === undefined
              ? {}
              : { purchaseTransactionId: body.purchaseTransactionId }),
            ...(body.conversionCreditTransactionId === undefined
              ? {}
              : { conversionCreditTransactionId: body.conversionCreditTransactionId }),
            ...(body.notes === undefined ? {} : { notes: body.notes })
          },
          params: { header: { "Idempotency-Key": key } }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = EmiPlanSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    onSuccess: async () => {
      setKey(generateRequestId());
      await client.invalidateQueries({ queryKey: qk.emis() });
    }
  });
}

export function useUpdateEmiPlan(): UseMutationResult<EmiPlan, Error, UpdateEmiPlanRequest> {
  const client = useQueryClient();
  const [key, setKey] = useState(generateRequestId);

  return useMutation({
    mutationFn: async ({ emiId, body }): Promise<EmiPlan> => {
      try {
        const result = await apiClient.PATCH("/v1/emis/{emiId}", {
          params: { path: { emiId }, header: { "Idempotency-Key": key } },
          body: {
            ...(body.name === undefined ? {} : { name: body.name }),
            ...(body.merchantName === undefined ? {} : { merchantName: body.merchantName }),
            ...(body.originalPrincipalMinor === undefined
              ? {}
              : { originalPrincipalMinor: body.originalPrincipalMinor }),
            ...(body.totalInstallments === undefined
              ? {}
              : { totalInstallments: body.totalInstallments }),
            ...(body.interestRateBps === undefined
              ? {}
              : { interestRateBps: body.interestRateBps }),
            ...(body.expectedMonthlyPrincipalMinor === undefined
              ? {}
              : { expectedMonthlyPrincipalMinor: body.expectedMonthlyPrincipalMinor }),
            ...(body.expectedMonthlyInterestMinor === undefined
              ? {}
              : { expectedMonthlyInterestMinor: body.expectedMonthlyInterestMinor }),
            ...(body.startDate === undefined ? {} : { startDate: body.startDate.toISOString() }),
            ...(body.firstInstallmentDate === undefined
              ? {}
              : {
                  firstInstallmentDate:
                    body.firstInstallmentDate === null
                      ? null
                      : body.firstInstallmentDate.toISOString()
                }),
            ...(body.billingDay === undefined ? {} : { billingDay: body.billingDay }),
            ...(body.status === undefined ? {} : { status: body.status }),
            ...(body.purchaseTransactionId === undefined
              ? {}
              : { purchaseTransactionId: body.purchaseTransactionId }),
            ...(body.conversionCreditTransactionId === undefined
              ? {}
              : { conversionCreditTransactionId: body.conversionCreditTransactionId }),
            ...(body.notes === undefined ? {} : { notes: body.notes })
          }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = EmiPlanSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    onSuccess: async (_data, variables) => {
      setKey(generateRequestId());
      await Promise.all([
        client.invalidateQueries({ queryKey: qk.emis() }),
        client.invalidateQueries({ queryKey: qk.emiDetail(variables.emiId) })
      ]);
    }
  });
}

export function useRecordEmiInstallment(): UseMutationResult<
  EmiInstallmentMutationResult,
  Error,
  RecordInstallmentRequest
> {
  const client = useQueryClient();
  const [key, setKey] = useState(generateRequestId);

  return useMutation({
    mutationFn: async ({ emiId, body }): Promise<EmiInstallmentMutationResult> => {
      try {
        const result = await apiClient.POST("/v1/emis/{emiId}/installments", {
          params: { path: { emiId }, header: { "Idempotency-Key": key } },
          body: {
            installmentNumber: body.installmentNumber,
            ...(body.billedAt === undefined ? {} : { billedAt: body.billedAt.toISOString() }),
            ...(body.principalMinor === undefined ? {} : { principalMinor: body.principalMinor }),
            ...(body.interestMinor === undefined ? {} : { interestMinor: body.interestMinor }),
            ...(body.principalTransactionId === undefined
              ? {}
              : { principalTransactionId: body.principalTransactionId }),
            ...(body.interestTransactionId === undefined
              ? {}
              : { interestTransactionId: body.interestTransactionId }),
            ...(body.notes === undefined ? {} : { notes: body.notes })
          }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = EmiInstallmentMutationResultSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    onSuccess: async (_data, variables) => {
      setKey(generateRequestId());
      await Promise.all([
        client.invalidateQueries({ queryKey: qk.emis() }),
        client.invalidateQueries({ queryKey: qk.emiDetail(variables.emiId) })
      ]);
    }
  });
}

export function useUpdateEmiInstallment(): UseMutationResult<
  EmiInstallmentMutationResult,
  Error,
  UpdateInstallmentRequest
> {
  const client = useQueryClient();
  const [key, setKey] = useState(generateRequestId);

  return useMutation({
    mutationFn: async ({ emiId, installmentId, body }): Promise<EmiInstallmentMutationResult> => {
      try {
        const result = await apiClient.PATCH("/v1/emis/{emiId}/installments/{installmentId}", {
          params: { path: { emiId, installmentId }, header: { "Idempotency-Key": key } },
          body: {
            ...(body.billedAt === undefined ? {} : { billedAt: body.billedAt.toISOString() }),
            ...(body.principalMinor === undefined ? {} : { principalMinor: body.principalMinor }),
            ...(body.interestMinor === undefined ? {} : { interestMinor: body.interestMinor }),
            ...(body.principalTransactionId === undefined
              ? {}
              : { principalTransactionId: body.principalTransactionId }),
            ...(body.interestTransactionId === undefined
              ? {}
              : { interestTransactionId: body.interestTransactionId }),
            ...(body.notes === undefined ? {} : { notes: body.notes })
          }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = EmiInstallmentMutationResultSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    onSuccess: async (_data, variables) => {
      setKey(generateRequestId());
      await Promise.all([
        client.invalidateQueries({ queryKey: qk.emis() }),
        client.invalidateQueries({ queryKey: qk.emiDetail(variables.emiId) })
      ]);
    }
  });
}

export function useDeleteEmiInstallment(): UseMutationResult<
  EmiPlan,
  Error,
  DeleteInstallmentRequest
> {
  const client = useQueryClient();
  const [key, setKey] = useState(generateRequestId);

  return useMutation({
    mutationFn: async ({ emiId, installmentId }): Promise<EmiPlan> => {
      try {
        const result = await apiClient.DELETE("/v1/emis/{emiId}/installments/{installmentId}", {
          params: { path: { emiId, installmentId }, header: { "Idempotency-Key": key } }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = EmiPlanSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    onSuccess: async (_data, variables) => {
      setKey(generateRequestId());
      await Promise.all([
        client.invalidateQueries({ queryKey: qk.emis() }),
        client.invalidateQueries({ queryKey: qk.emiDetail(variables.emiId) })
      ]);
    }
  });
}
