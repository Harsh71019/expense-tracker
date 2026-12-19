import { HttpStatus } from "@nestjs/common";

import { DomainError } from "./domain-error.js";

export class InvalidSafetyBufferPreferenceError extends DomainError {
  readonly code = "safety_buffer.invalid_preference";
  readonly status = HttpStatus.UNPROCESSABLE_ENTITY;
  readonly retryable = false;
}
