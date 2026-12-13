import { HttpStatus } from "@nestjs/common";

import { DomainError } from "./domain-error.js";

export class InvalidEmiAccountError extends DomainError {
  readonly code = "emi.invalid_account_type";
  readonly status = HttpStatus.UNPROCESSABLE_ENTITY;
  readonly retryable = false;

  constructor(message = "EMI plans can only be linked to credit-card accounts.") {
    super(message);
  }
}

export class EmiTransactionIneligibleError extends DomainError {
  readonly code = "emi.transaction_ineligible";
  readonly status = HttpStatus.UNPROCESSABLE_ENTITY;
  readonly retryable = false;
}

export class EmiTransactionAlreadyLinkedError extends DomainError {
  readonly code = "emi.transaction_already_linked";
  readonly status = HttpStatus.CONFLICT;
  readonly retryable = false;

  constructor(message = "This transaction is already linked to an EMI plan or installment.") {
    super(message);
  }
}

export class DuplicateEmiInstallmentError extends DomainError {
  readonly code = "emi.duplicate_installment_number";
  readonly status = HttpStatus.CONFLICT;
  readonly retryable = false;

  constructor(installmentNumber: number) {
    super(`Installment #${installmentNumber} has already been recorded for this EMI plan.`);
  }
}

export class EmiInstallmentOutOfRangeError extends DomainError {
  readonly code = "emi.installment_out_of_range";
  readonly status = HttpStatus.UNPROCESSABLE_ENTITY;
  readonly retryable = false;

  constructor(installmentNumber: number, totalInstallments: number) {
    super(
      `Installment #${installmentNumber} exceeds this plan's total installments (${totalInstallments}).`
    );
  }
}
