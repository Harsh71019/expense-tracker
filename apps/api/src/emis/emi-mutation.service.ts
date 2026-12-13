import { Injectable } from "@nestjs/common";
import {
  EmiInstallmentMutationResultSchema,
  EmiPlanSchema,
  type CreateEmiInstallment,
  type CreateEmiPlan,
  type EmiInstallmentId,
  type EmiInstallmentMutationResult,
  type EmiPlan,
  type EmiPlanId,
  type UpdateEmiInstallment,
  type UpdateEmiPlan
} from "@treasury-ops/shared";

import {
  IdempotencyPostgresService,
  type IdempotentResult
} from "../common/idempotency/idempotency-postgres.service.js";
import { EmiService } from "./emi.service.js";

@Injectable()
export class EmiMutationService {
  constructor(
    private readonly emis: EmiService,
    private readonly idempotency: IdempotencyPostgresService
  ) {}

  create(userId: string, input: CreateEmiPlan, key: string): Promise<IdempotentResult<EmiPlan>> {
    return this.idempotency.execute(userId, "emi.plan.create", key, input, EmiPlanSchema, (tx) =>
      this.emis.createInTx(userId, input, tx)
    );
  }

  update(
    userId: string,
    emiPlanId: EmiPlanId,
    patch: UpdateEmiPlan,
    key: string
  ): Promise<IdempotentResult<EmiPlan>> {
    return this.idempotency.execute(
      userId,
      "emi.plan.update",
      key,
      { emiPlanId, patch },
      EmiPlanSchema,
      (tx) => this.emis.updateInTx(userId, emiPlanId, patch, tx)
    );
  }

  recordInstallment(
    userId: string,
    emiPlanId: EmiPlanId,
    input: CreateEmiInstallment,
    key: string
  ): Promise<IdempotentResult<EmiInstallmentMutationResult>> {
    return this.idempotency.execute(
      userId,
      "emi.installment.create",
      key,
      { emiPlanId, input },
      EmiInstallmentMutationResultSchema,
      (tx) => this.emis.recordInstallmentInTx(userId, emiPlanId, input, tx)
    );
  }

  updateInstallment(
    userId: string,
    emiPlanId: EmiPlanId,
    installmentId: EmiInstallmentId,
    patch: UpdateEmiInstallment,
    key: string
  ): Promise<IdempotentResult<EmiInstallmentMutationResult>> {
    return this.idempotency.execute(
      userId,
      "emi.installment.update",
      key,
      { emiPlanId, installmentId, patch },
      EmiInstallmentMutationResultSchema,
      (tx) => this.emis.updateInstallmentInTx(userId, emiPlanId, installmentId, patch, tx)
    );
  }

  deleteInstallment(
    userId: string,
    emiPlanId: EmiPlanId,
    installmentId: EmiInstallmentId,
    key: string
  ): Promise<IdempotentResult<EmiPlan>> {
    return this.idempotency.execute(
      userId,
      "emi.installment.delete",
      key,
      { emiPlanId, installmentId },
      EmiPlanSchema,
      (tx) => this.emis.deleteInstallmentInTx(userId, emiPlanId, installmentId, tx)
    );
  }
}
