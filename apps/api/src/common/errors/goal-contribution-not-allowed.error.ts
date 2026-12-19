import { HttpStatus } from "@nestjs/common";

import { DomainError } from "./domain-error.js";

export class GoalContributionNotAllowedError extends DomainError {
  readonly code = "goal.contribution_not_allowed";
  readonly status = HttpStatus.CONFLICT;
  readonly retryable = false;
}
