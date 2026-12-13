import { Module } from "@nestjs/common";

import { FinancialProfilesModule } from "../financial-profiles/financial-profiles.module.js";
import { FinancialSafetyModule } from "../financial-safety/financial-safety.module.js";
import { NetWorthModule } from "../net-worth/net-worth.module.js";
import { ReportsModule } from "../reports/reports.module.js";
import { RetirementController } from "./retirement.controller.js";
import { RetirementService } from "./retirement.service.js";

@Module({
  imports: [FinancialProfilesModule, NetWorthModule, FinancialSafetyModule, ReportsModule],
  controllers: [RetirementController],
  providers: [RetirementService],
  exports: [RetirementService]
})
export class RetirementModule {}
