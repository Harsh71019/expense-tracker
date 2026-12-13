import { Module } from "@nestjs/common";

import { AccountsModule } from "../accounts/accounts.module.js";
import { AuditModule } from "../audit/audit.module.js";
import { TransactionsModule } from "../transactions/transactions.module.js";
import { EmiMutationService } from "./emi-mutation.service.js";
import { EmiController } from "./emi.controller.js";
import { EmiRepository } from "./emi.repository.js";
import { EmiService } from "./emi.service.js";

@Module({
  imports: [AccountsModule, AuditModule, TransactionsModule],
  controllers: [EmiController],
  providers: [EmiRepository, EmiService, EmiMutationService],
  exports: [EmiService, EmiRepository]
})
export class EmisModule {}
