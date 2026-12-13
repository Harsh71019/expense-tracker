import { Module } from "@nestjs/common";

import { CategoriesModule } from "../categories/categories.module.js";
import { CategoryRecommendationController } from "./category-recommendation.controller.js";
import { CategoryRuleController } from "./category-rule.controller.js";
import { CategoryRuleRepository } from "./category-rule.repository.js";
import { CategoryRuleService } from "./category-rule.service.js";
import { CategoryRuleMutationService } from "./category-rule-mutation.service.js";
import { CategoryRulesOverviewService } from "./category-rules-overview.service.js";
import { CategorySuggestionRepository } from "./category-suggestion.repository.js";
import { CategorySuggestionService } from "./category-suggestion.service.js";

@Module({
  imports: [CategoriesModule],
  controllers: [CategoryRuleController, CategoryRecommendationController],
  providers: [
    CategoryRuleRepository,
    CategoryRuleService,
    CategoryRuleMutationService,
    CategoryRulesOverviewService,
    CategorySuggestionRepository,
    CategorySuggestionService
  ],
  exports: [CategoryRuleRepository, CategorySuggestionService, CategoryRulesOverviewService]
})
export class CategoryRulesModule {}
