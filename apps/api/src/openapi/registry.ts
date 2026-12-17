/**
 * @file registry.ts
 * @description OpenAPI Specification Registry.
 *
 * This file serves as the single source of truth for the API specification.
 * It uses `@asteasolutions/zod-to-openapi` to declare endpoints and map request/response
 * structures to Zod schemas imported from `@treasury-ops/shared`.
 *
 * DESIGN INVARIANTS:
 * 1. Schema Derivation: Never duplicate schema structures. All schemas used here
 *    MUST be imported directly from `@treasury-ops/shared`.
 * 2. Shared Registry Singleton: This `registry` instance is shared between the
 *    runtime endpoint (`OpenApiController`) and the static file generator script
 *    (`generate-openapi.ts`). This ensures the live docs and the web client generated
 *    types can never drift.
 * 3. Component Registration: Schemes like `cookieAuth` must be registered using
 *    `registry.registerComponent` so that the OpenAPI document generator properly
 *    includes them under components.
 */

import { extendZodWithOpenApi, OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import {
  BatchCategorizeTransactionsResultSchema,
  BatchCategorizeTransactionsSchema,
  AccountIdSchema,
  AccountInsightsQuerySchema,
  AccountInsightsSchema,
  AccountSchema,
  AccountsOverviewQuerySchema,
  AccountsOverviewSchema,
  UpdateAccountSchema,
  AcknowledgeExtraTransactionSchema,
  ApiKeySchema,
  BillDetailSchema,
  BillPageSchema,
  BillPaymentResultSchema,
  BillsOverviewSchema,
  BillStatementRowIdSchema,
  BillStatementRowPageSchema,
  BillStatementRowSchema,
  BillStatementUploadSchema,
  CashflowQuerySchema,
  CashflowResponseSchema,
  CashflowForecastQuerySchema,
  CashflowForecastOverviewSchema,
  CashflowForecastRecomputeResponseSchema,
  CashflowForecastSnapshotSchema,
  CategoryIdSchema,
  CategorySchema,
  CategoriesOverviewQuerySchema,
  CategoriesOverviewSchema,
  CategoryRuleIdSchema,
  CategoryRuleSchema,
  CategoryRulesOverviewSchema,
  CategoryRecommendationQuerySchema,
  CategoryRecommendationResponseSchema,
  CreateAccountSchema,
  CreateApiKeyResponseSchema,
  CreateApiKeySchema,
  CreateCategorySchema,
  CreateCategoryRuleSchema,
  CreateCreditCardPaymentSchema,
  CreateEmiInstallmentSchema,
  CreateEmiPlanSchema,
  CreateTransactionSchema,
  CreditCardBillIdSchema,
  CreditCardBillSchema,
  CreditCardConfigInputSchema,
  CreditCardPaymentResultSchema,
  CardsOverviewSchema,
  DashboardInvestmentsSchema,
  DashboardPeriodQuerySchema,
  DashboardStatsQuerySchema,
  DashboardStatsSchema,
  DashboardSummarySchema,
  EmiInstallmentIdSchema,
  EmiInstallmentMutationResultSchema,
  EmiOverviewSchema,
  EmiPlanDetailSchema,
  EmiPlanIdSchema,
  EmiPlanPageSchema,
  EmiPlanSchema,
  EmiSummarySchema,
  InvestmentPulseSchema,
  LifetimeStatsSchema,
  ListEmiPlansQuerySchema,
  MonthlyPaceSchema,
  UpdateEmiInstallmentSchema,
  UpdateEmiPlanSchema,
  MonthlySpendingSchema,
  RetirementBaselineSchema,
  RetirementSimulateRequestSchema,
  RetirementSimulateResponseSchema,
  SalaryPulseSchema,
  SpendingQuotesResponseSchema,
  ExportCsvQuerySchema,
  ExportPreviewSchema,
  ListTransactionsQuerySchema,
  ListCategoriesQuerySchema,
  ProblemDetailsSchema,
  RecentActivityItemSchema,
  RecentActivityQuerySchema,
  RecurringForecastQuerySchema,
  RecurringForecastSchema,
  SpendMixQuerySchema,
  SpendMixSchema,
  TopSpendingItemSchema,
  TopSpendingQuerySchema,
  TransactionIdSchema,
  TransactionInsightsSchema,
  TransactionOverviewQuerySchema,
  TransactionOverviewSchema,
  QuickPresetsResponseSchema,
  TransactionPageSchema,
  TransactionSchema,
  UpdateCategoryGroupSchema,
  UpdateCategorySchema,
  UpdateTransactionSchema,
  CreateTransferSchema,
  TransferSchema,
  TransferReversalSchema,
  TransfersOverviewQuerySchema,
  TransfersOverviewSchema,
  TransferGroupIdSchema,
  CreateAssetSchema,
  AssetSchema,
  AssetsOverviewQuerySchema,
  AssetsOverviewSchema,
  AssetIdSchema,
  BudgetIdSchema,
  BudgetPageSchema,
  BudgetsOverviewQuerySchema,
  BudgetsOverviewResponseSchema,
  BudgetSchema,
  CreateValuationSchema,
  MarketRatesSchema,
  ValuationSchema,
  ValuationPageSchema,
  NetWorthSchema,
  ImportBatchSchema,
  ImportsOverviewSchema,
  ImportReconciliationSummarySchema,
  AccountImportMappingSchema,
  ImportBatchIdSchema,
  PreviewStagedRowsQuerySchema,
  StagedRowIdSchema,
  StagedRowPageSchema,
  StagedRowSchema,
  UpdateStagedRowSchema,
  ListProfileActivityQuerySchema,
  ProfileActivityPageSchema,
  ProfileOverviewSchema,
  UserProfileSchema,
  UserProfileUpdateSchema,
  CreateSalaryVersionSchema,
  FinancialProfileSchema,
  FinancialProfileStateSchema,
  FinancialProfileUpdateSchema,
  ListSalaryVersionsQuerySchema,
  SalaryStatisticsQuerySchema,
  SalaryStatisticsSchema,
  SalaryVersionPageSchema,
  SalaryVersionSchema,
  CreateDeclaredDebtSchema,
  DeclaredDebtIdSchema,
  DeclaredDebtPageSchema,
  DeclaredDebtSchema,
  ListDeclaredDebtsQuerySchema,
  ProtectionSnapshotSchema,
  ProtectionStateSchema,
  UpdateDeclaredDebtSchema,
  UpsertProtectionSchema,
  MonthSchema,
  MonthlyReportSchema,
  ReportsOverviewQuerySchema,
  ReportsOverviewSchema,
  InsightsOverviewSchema,
  CreateRecurringRuleSchema,
  CreateGoalSchema,
  CreateGoalContributionSchema,
  GoalContributionSchema,
  GoalIdSchema,
  GoalPlanSchema,
  GoalSchema,
  GoalsOverviewSchema,
  ListGoalsQuerySchema,
  ListBillsQuerySchema,
  ListBillStatementRowsQuerySchema,
  ListRecurringReconciliationsQuerySchema,
  ListRecurringOccurrencesQuerySchema,
  LinkRecurringOccurrencePaymentSchema,
  RecurringOccurrenceIdSchema,
  RecurringOccurrencePageSchema,
  RecurringOccurrenceSchema,
  RecurringOverviewSchema,
  RecurringReconciliationReviewItemSchema,
  ReorderGoalsSchema,
  RecurringReconciliationIdSchema,
  RecurringReconciliationSchema,
  RecurringRuleIdSchema,
  RecurringRuleSchema,
  AcceptDetectedStreamSchema,
  DetectedRecurringStreamIdSchema,
  DetectedStreamPageSchema,
  DetectedStreamReviewSchema,
  RejectDetectedStreamSchema,
  RecurringStatsSchema,
  ResolveRecurringReconciliationSchema,
  LinkBillPaymentSchema,
  PayCreditCardBillSchema,
  UpdateApiKeySchema,
  UpdateBillStatementRowSchema,
  UpdateRecurringRuleSchema,
  DismissSpendingWarningResponseSchema,
  ListSpendingWarningsQuerySchema,
  SpendingWarningIdSchema,
  SpendingWarningPageSchema,
  SpendingWarningsOverviewSchema,
  UpdateGoalSchema,
  ListBudgetsQuerySchema,
  UpsertBudgetSchema,
  ConfirmPendingTransactionSchema,
  CreatePendingTransactionSchema,
  ListPendingTransactionsQuerySchema,
  PendingTransactionIdSchema,
  PendingTransactionSchema,
  DismissReviewItemRequestSchema,
  DismissReviewItemResponseSchema,
  ListReviewInboxQuerySchema,
  ReviewInboxPageSchema,
  ReviewInboxSummarySchema,
  ReviewItemIdSchema,
  SubmitReviewFeedbackRequestSchema,
  SubmitReviewFeedbackResponseSchema,
  GoalFeasibilityQuerySchema,
  GoalFeasibilityReportSchema,
  CreateSafetyBufferPreferenceSchema,
  SafetyBufferPreferenceSchema,
  SafetyBufferStateSchema,
  SafetyBufferVersionPageSchema,
  FinancialDiagnosticQuerySchema,
  FinancialDiagnosticSchema,
  EssentialBurnQuerySchema,
  EssentialBurnResponseSchema,
  ListReserveSourcesQuerySchema,
  ReserveSourceIdSchema,
  ReserveSourceKindSchema,
  ReserveSourcePageSchema,
  ReserveSourceSchema,
  ReserveSummaryQuerySchema,
  ReserveSummarySchema,
  UpdateReserveSourceSchema,
  SafetyEvaluationQuerySchema,
  SafetyEvaluationRefreshRequestSchema,
  SafetyEvaluationSchema,
  CreateReceivableCorrectionSchema,
  CreateReceivableSchema,
  ListReceivableEventsQuerySchema,
  ListReceivablesQuerySchema,
  ReceivableEventPageSchema,
  ReceivableIdSchema,
  ReceivableMutationResultSchema,
  ReceivablePageSchema,
  ReceivableSchema,
  ReceivableSummarySchema,
  ReceivablesOverviewSchema,
  RecordReceivableRepaymentSchema,
  UpdateReceivableMetadataSchema,
  AssetFundingIdSchema,
  AssetFundingMutationResultSchema,
  AssetFundingPageSchema,
  LinkTransactionToAssetSchema,
  CreateInvestmentTransactionSchema,
  CreateMarketLinkedAssetSchema,
  ReverseAssetFundingResultSchema,
  ListAssetFundingsQuerySchema,
  AssetMarketLinkSchema,
  AssetCurrentPositionSchema,
  AssetPositionEventIdSchema,
  AssetPositionEventPageSchema,
  AssetPositionEventSchema,
  CreateAssetMarketLinkRequestSchema,
  CreateManualAssetPositionEventSchema,
  ListAssetPositionEventsQuerySchema,
  ReverseAssetPositionEventResultSchema,
  AssetMarketValuationDetailsSchema,
  DisposalEstimateResultSchema,
  EstimateDisposalRequestSchema,
  ListMarketInstrumentsQuerySchema,
  MarketInstrumentPageSchema,
  PortfolioImportBatchCommitResultSchema,
  PortfolioImportBatchIdSchema,
  PortfolioImportBatchSchema,
  PortfolioImportRowIdSchema,
  PortfolioImportRowPageSchema,
  PortfolioImportRowSchema,
  UpdatePortfolioImportRowSchema
} from "@treasury-ops/shared";
import { z } from "zod";

extendZodWithOpenApi(z);

const registry = new OpenAPIRegistry();

const Account = AccountSchema.meta({ id: "Account" });
const AccountInsights = AccountInsightsSchema.meta({ id: "AccountInsights" });
const AccountsOverview = AccountsOverviewSchema.meta({ id: "AccountsOverview" });
const Category = CategorySchema.meta({ id: "Category" });
const CategoriesOverview = CategoriesOverviewSchema.meta({ id: "CategoriesOverview" });
const CategoryRule = CategoryRuleSchema.meta({ id: "CategoryRule" });
const CategoryRulesOverview = CategoryRulesOverviewSchema.meta({ id: "CategoryRulesOverview" });
const CategoryRecommendationResponse = CategoryRecommendationResponseSchema.meta({
  id: "CategoryRecommendationResponse"
});
const Transaction = TransactionSchema.meta({ id: "Transaction" });
const TransactionPage = TransactionPageSchema.meta({ id: "TransactionPage" });
const TransactionInsights = TransactionInsightsSchema.meta({ id: "TransactionInsights" });
const BatchCategorizeTransactionsResult = BatchCategorizeTransactionsResultSchema.meta({
  id: "BatchCategorizeTransactionsResult"
});
const ProblemDetails = ProblemDetailsSchema.meta({ id: "ProblemDetails" });
const Transfer = TransferSchema.meta({ id: "Transfer" });
const TransferReversal = TransferReversalSchema.meta({ id: "TransferReversal" });
const TransfersOverview = TransfersOverviewSchema.meta({ id: "TransfersOverview" });
const Asset = AssetSchema.meta({ id: "Asset" });
const AssetsOverview = AssetsOverviewSchema.meta({ id: "AssetsOverview" });
const MarketRates = MarketRatesSchema.meta({ id: "MarketRates" });
const Valuation = ValuationSchema.meta({ id: "Valuation" });
const ValuationPage = ValuationPageSchema.meta({ id: "ValuationPage" });
const NetWorth = NetWorthSchema.meta({ id: "NetWorth" });
const ImportBatch = ImportBatchSchema.meta({ id: "ImportBatch" });
const ImportsOverview = ImportsOverviewSchema.meta({ id: "ImportsOverview" });
const ExportPreview = ExportPreviewSchema.meta({ id: "ExportPreview" });
const QuickPresetsResponse = QuickPresetsResponseSchema.meta({ id: "QuickPresetsResponse" });
const ImportReconciliationSummary = ImportReconciliationSummarySchema.meta({
  id: "ImportReconciliationSummary"
});
const AccountImportMapping = AccountImportMappingSchema.meta({ id: "AccountImportMapping" });
const StagedRow = StagedRowSchema.meta({ id: "StagedRow" });
const StagedRowPage = StagedRowPageSchema.meta({ id: "StagedRowPage" });
const UserProfile = UserProfileSchema.meta({ id: "UserProfile" });
const ProfileOverview = ProfileOverviewSchema.meta({ id: "ProfileOverview" });
const ProfileActivityPage = ProfileActivityPageSchema.meta({ id: "ProfileActivityPage" });
const FinancialProfile = FinancialProfileSchema.meta({ id: "FinancialProfile" });
const FinancialProfileState = FinancialProfileStateSchema.meta({ id: "FinancialProfileState" });
const SalaryVersion = SalaryVersionSchema.meta({ id: "SalaryVersion" });
const SalaryVersionPage = SalaryVersionPageSchema.meta({ id: "SalaryVersionPage" });
const SalaryStatistics = SalaryStatisticsSchema.meta({ id: "SalaryStatistics" });
const ProtectionState = ProtectionStateSchema.meta({ id: "ProtectionState" });
const ProtectionSnapshot = ProtectionSnapshotSchema.meta({ id: "ProtectionSnapshot" });
const DeclaredDebt = DeclaredDebtSchema.meta({ id: "DeclaredDebt" });
const DeclaredDebtPage = DeclaredDebtPageSchema.meta({ id: "DeclaredDebtPage" });
const MonthlyReport = MonthlyReportSchema.meta({ id: "MonthlyReport" });
const ReportsOverview = ReportsOverviewSchema.meta({ id: "ReportsOverview" });
const InsightsOverview = InsightsOverviewSchema.meta({ id: "InsightsOverview" });
const SpendingWarningsOverview = SpendingWarningsOverviewSchema.meta({
  id: "SpendingWarningsOverview"
});
const RecurringRule = RecurringRuleSchema.meta({ id: "RecurringRule" });
const DetectedStreamPage = DetectedStreamPageSchema.meta({ id: "DetectedStreamPage" });
const DetectedStreamReview = DetectedStreamReviewSchema.meta({ id: "DetectedStreamReview" });
const RecurringStats = RecurringStatsSchema.meta({ id: "RecurringStats" });
const RecurringOverview = RecurringOverviewSchema.meta({ id: "RecurringOverview" });
const RecurringReconciliation = RecurringReconciliationSchema.meta({
  id: "RecurringReconciliation"
});
const RecurringReconciliationReviewItem = RecurringReconciliationReviewItemSchema.meta({
  id: "RecurringReconciliationReviewItem"
});
const RecurringOccurrence = RecurringOccurrenceSchema.meta({ id: "RecurringOccurrence" });
const RecurringOccurrencePage = RecurringOccurrencePageSchema.meta({
  id: "RecurringOccurrencePage"
});
const SpendingWarningPage = SpendingWarningPageSchema.meta({ id: "SpendingWarningPage" });
const DismissSpendingWarningResponse = DismissSpendingWarningResponseSchema.meta({
  id: "DismissSpendingWarningResponse"
});
const Budget = BudgetSchema.meta({ id: "Budget" });
const BudgetPage = BudgetPageSchema.meta({ id: "BudgetPage" });
const BudgetsOverviewResponse = BudgetsOverviewResponseSchema.meta({
  id: "BudgetsOverviewResponse"
});
const Goal = GoalSchema.meta({ id: "Goal" });
const GoalContribution = GoalContributionSchema.meta({ id: "GoalContribution" });
const GoalPlan = GoalPlanSchema.meta({ id: "GoalPlan" });
const GoalsOverview = GoalsOverviewSchema.meta({ id: "GoalsOverview" });
const Receivable = ReceivableSchema.meta({ id: "Receivable" });
const ReceivablePage = ReceivablePageSchema.meta({ id: "ReceivablePage" });
const ReceivableEventPage = ReceivableEventPageSchema.meta({ id: "ReceivableEventPage" });
const ReceivableMutationResult = ReceivableMutationResultSchema.meta({
  id: "ReceivableMutationResult"
});
const ReceivableSummary = ReceivableSummarySchema.meta({ id: "ReceivableSummary" });
const ReceivablesOverview = ReceivablesOverviewSchema.meta({ id: "ReceivablesOverview" });
const PendingTransaction = PendingTransactionSchema.meta({ id: "PendingTransaction" });
const DashboardSummary = DashboardSummarySchema.meta({ id: "DashboardSummary" });
const RecentActivityItem = RecentActivityItemSchema.meta({ id: "RecentActivityItem" });
const DashboardStats = DashboardStatsSchema.meta({ id: "DashboardStats" });
const CashflowResponse = CashflowResponseSchema.meta({ id: "CashflowResponse" });
const CashflowForecastSnapshot = CashflowForecastSnapshotSchema.meta({
  id: "CashflowForecastSnapshot"
});
const CashflowForecastOverview = CashflowForecastOverviewSchema.meta({
  id: "CashflowForecastOverview"
});
const CashflowForecastRecomputeResponse = CashflowForecastRecomputeResponseSchema.meta({
  id: "CashflowForecastRecomputeResponse"
});
const MonthlySpending = MonthlySpendingSchema.meta({ id: "MonthlySpending" });
const TopSpendingItem = TopSpendingItemSchema.meta({ id: "TopSpendingItem" });
const SpendMix = SpendMixSchema.meta({ id: "SpendMix" });
const DashboardInvestments = DashboardInvestmentsSchema.meta({ id: "DashboardInvestments" });
const RecurringForecast = RecurringForecastSchema.meta({ id: "RecurringForecast" });
const SalaryPulse = SalaryPulseSchema.meta({ id: "SalaryPulse" });
const CardsOverview = CardsOverviewSchema.meta({ id: "CardsOverview" });
const MonthlyPace = MonthlyPaceSchema.meta({ id: "MonthlyPace" });
const InvestmentPulse = InvestmentPulseSchema.meta({ id: "InvestmentPulse" });
const LifetimeStats = LifetimeStatsSchema.meta({ id: "LifetimeStats" });
const SpendingQuotesResponse = SpendingQuotesResponseSchema.meta({ id: "SpendingQuotesResponse" });
const RetirementBaseline = RetirementBaselineSchema.meta({ id: "RetirementBaseline" });
const RetirementSimulateResponse = RetirementSimulateResponseSchema.meta({
  id: "RetirementSimulateResponse"
});
const CreditCardBill = CreditCardBillSchema.meta({ id: "CreditCardBill" });
const BillPage = BillPageSchema.meta({ id: "BillPage" });
const BillsOverview = BillsOverviewSchema.meta({ id: "BillsOverview" });
const BillDetail = BillDetailSchema.meta({ id: "BillDetail" });
const BillStatementUpload = BillStatementUploadSchema.meta({ id: "BillStatementUpload" });
const BillStatementRow = BillStatementRowSchema.meta({ id: "BillStatementRow" });
const BillStatementRowPage = BillStatementRowPageSchema.meta({ id: "BillStatementRowPage" });
const BillPaymentResult = BillPaymentResultSchema.meta({ id: "BillPaymentResult" });
const CreditCardPaymentResult = CreditCardPaymentResultSchema.meta({
  id: "CreditCardPaymentResult"
});
const ReviewInboxPage = ReviewInboxPageSchema.meta({ id: "ReviewInboxPage" });
const ReviewInboxSummary = ReviewInboxSummarySchema.meta({ id: "ReviewInboxSummary" });
const DismissReviewItemResponse = DismissReviewItemResponseSchema.meta({
  id: "DismissReviewItemResponse"
});
const SubmitReviewFeedbackResponse = SubmitReviewFeedbackResponseSchema.meta({
  id: "SubmitReviewFeedbackResponse"
});
const GoalFeasibilityReport = GoalFeasibilityReportSchema.meta({ id: "GoalFeasibilityReport" });
const SafetyBufferPreference = SafetyBufferPreferenceSchema.meta({ id: "SafetyBufferPreference" });
const SafetyBufferState = SafetyBufferStateSchema.meta({ id: "SafetyBufferState" });
const SafetyBufferVersionPage = SafetyBufferVersionPageSchema.meta({
  id: "SafetyBufferVersionPage"
});
const FinancialDiagnostic = FinancialDiagnosticSchema.meta({ id: "FinancialDiagnostic" });
const EssentialBurnResponse = EssentialBurnResponseSchema.meta({ id: "EssentialBurnResponse" });
const ReserveSource = ReserveSourceSchema.meta({ id: "ReserveSource" });
const ReserveSourcePage = ReserveSourcePageSchema.meta({ id: "ReserveSourcePage" });
const ReserveSummary = ReserveSummarySchema.meta({ id: "ReserveSummary" });
const SafetyEvaluation = SafetyEvaluationSchema.meta({ id: "SafetyEvaluation" });
const AssetFundingMutationResult = AssetFundingMutationResultSchema.meta({
  id: "AssetFundingMutationResult"
});
const AssetFundingPage = AssetFundingPageSchema.meta({ id: "AssetFundingPage" });
const ReverseAssetFundingResult = ReverseAssetFundingResultSchema.meta({
  id: "ReverseAssetFundingResult"
});
const AssetMarketLink = AssetMarketLinkSchema.meta({ id: "AssetMarketLink" });
const AssetCurrentPosition = AssetCurrentPositionSchema.meta({ id: "AssetCurrentPosition" });
const AssetPositionEvent = AssetPositionEventSchema.meta({ id: "AssetPositionEvent" });
const MarketLinkedAssetCreationResult = z
  .object({ asset: Asset, marketLink: AssetMarketLink, openingPosition: AssetPositionEvent })
  .meta({ id: "MarketLinkedAssetCreationResult" });
const AssetPositionEventPage = AssetPositionEventPageSchema.meta({ id: "AssetPositionEventPage" });
const ReverseAssetPositionEventResult = ReverseAssetPositionEventResultSchema.meta({
  id: "ReverseAssetPositionEventResult"
});

const reviewItemId = z.object({ id: ReviewItemIdSchema });

const accountId = z.object({ accountId: AccountIdSchema });
const categoryId = z.object({ categoryId: CategoryIdSchema });
const reserveSourceKindAndId = z.object({
  sourceKind: ReserveSourceKindSchema,
  sourceId: ReserveSourceIdSchema
});
const categoryRuleId = z.object({ ruleId: CategoryRuleIdSchema });
const transactionId = z.object({ transactionId: TransactionIdSchema });
const assetId = z.object({ assetId: AssetIdSchema });
const assetAndPositionEventId = z.object({
  assetId: AssetIdSchema,
  eventId: AssetPositionEventIdSchema
});
const receivableId = z.object({ receivableId: ReceivableIdSchema });
const assetFundingId = z.object({ fundingId: AssetFundingIdSchema });
const transferGroupId = z.object({ transferGroupId: TransferGroupIdSchema });
const importBatchId = z.object({ importBatchId: ImportBatchIdSchema });
const importBatchAndRowId = z.object({
  importBatchId: ImportBatchIdSchema,
  stagedRowId: StagedRowIdSchema
});
const month = z.object({ month: MonthSchema });
const recurringRuleId = z.object({ ruleId: RecurringRuleIdSchema });
const detectedStreamId = z.object({ streamId: DetectedRecurringStreamIdSchema });
const detectedStreamsQuery = z.object({
  cursor: z
    .string()
    .uuid()
    .optional()
    .openapi({ param: { name: "cursor", in: "query" } }),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(200)
    .default(50)
    .openapi({ param: { name: "limit", in: "query" } }),
  state: z
    .enum(["candidate", "mature", "stale"])
    .optional()
    .openapi({ param: { name: "state", in: "query" } })
});
const recurringRuleAndOccurrenceId = z.object({
  ruleId: RecurringRuleIdSchema,
  occurrenceId: RecurringOccurrenceIdSchema
});
const recurringReconciliationId = z.object({ id: RecurringReconciliationIdSchema });
const spendingWarningId = z.object({ warningId: SpendingWarningIdSchema });
const goalId = z.object({ goalId: GoalIdSchema });
const billId = z.object({ billId: CreditCardBillIdSchema });
const billAndRowId = z.object({
  billId: CreditCardBillIdSchema,
  rowId: BillStatementRowIdSchema
});
const budgetId = z.object({ budgetId: BudgetIdSchema });
const declaredDebtId = z.object({ debtId: DeclaredDebtIdSchema });
const pendingTransactionId = z.object({ id: PendingTransactionIdSchema });
const json = (schema: z.ZodType): { content: { "application/json": { schema: z.ZodType } } } => ({
  content: { "application/json": { schema } }
});
const problemResponses = {
  401: { description: "Unauthenticated", ...json(ProblemDetails) },
  422: { description: "Validation failed", ...json(ProblemDetails) },
  500: { description: "Internal error", ...json(ProblemDetails) }
};
const secured = [{ cookieAuth: [] }];
const securedByKeyOrCookie = [{ cookieAuth: [] }, { bearerAuth: [] }];
const idempotencyKeyHeaders = z.object({ "Idempotency-Key": z.string().uuid() });
const replayedHeaders = z.object({ "Idempotency-Replayed": z.literal("true") });
const optionalReplayHeaders = z.object({
  "Idempotency-Replayed": z.literal("true").optional()
});
const idempotencyConflictResponse = {
  409: {
    description: "Idempotency key was already used for different request intent",
    ...json(ProblemDetails)
  }
};

registry.registerPath({
  method: "get",
  path: "/v1/accounts",
  security: securedByKeyOrCookie,
  responses: { 200: { description: "Accounts", ...json(z.array(Account)) }, ...problemResponses }
});
registry.registerPath({
  method: "get",
  path: "/v1/accounts/overview",
  security: securedByKeyOrCookie,
  request: { query: AccountsOverviewQuerySchema },
  responses: {
    200: {
      description: "Accounts overview with balances, sparklines, and activity",
      ...json(AccountsOverview)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/accounts/{accountId}",
  security: securedByKeyOrCookie,
  request: { params: accountId },
  responses: {
    200: { description: "Account", ...json(Account) },
    404: { description: "Account not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/accounts/{accountId}",
  security: secured,
  request: {
    params: accountId,
    body: json(UpdateAccountSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Updated account, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(Account)
    },
    404: { description: "Account not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/accounts/{accountId}/insights",
  security: securedByKeyOrCookie,
  request: { params: accountId, query: AccountInsightsQuerySchema },
  responses: {
    200: { description: "Account insights", ...json(AccountInsights) },
    404: { description: "Account not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/accounts",
  security: secured,
  request: { body: json(CreateAccountSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the created account",
      headers: replayedHeaders,
      ...json(Account)
    },
    201: { description: "Created account", ...json(Account) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/imports/overview",
  operationId: "getImportsOverview",
  security: secured,
  responses: {
    200: { description: "Import batches summary & list", ...json(ImportsOverview) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/imports",
  security: secured,
  responses: {
    200: { description: "Import batches", ...json(z.array(ImportBatch)) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/transactions",
  operationId: "batchCategorizeTransactions",
  security: secured,
  request: {
    body: json(BatchCategorizeTransactionsSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Assigned one category to the selected transactions, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(BatchCategorizeTransactionsResult)
    },
    404: { description: "Category or transaction not found", ...json(ProblemDetails) },
    409: {
      description:
        "Category kind, transfer metadata, or idempotency intent conflicts with the batch",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/imports/accounts/{accountId}/mapping",
  security: secured,
  request: { params: accountId },
  responses: {
    200: { description: "Saved import mapping", ...json(AccountImportMapping) },
    404: { description: "Account not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/imports/{importBatchId}/preview",
  security: secured,
  request: { params: importBatchId, query: PreviewStagedRowsQuerySchema },
  responses: {
    200: { description: "Staged row page", ...json(StagedRowPage) },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/imports/{importBatchId}/reconciliation",
  security: secured,
  request: { params: importBatchId },
  responses: {
    200: {
      description: "Live statement reconciliation summary",
      ...json(ImportReconciliationSummary)
    },
    404: { description: "Not found", ...json(ProblemDetails) },
    409: { description: "Import is not a reconciliation", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/imports/{importBatchId}/rows/{stagedRowId}",
  security: secured,
  request: { params: importBatchAndRowId, body: json(UpdateStagedRowSchema) },
  responses: {
    200: { description: "Updated row", ...json(StagedRow) },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/imports/{importBatchId}/commit",
  security: secured,
  request: { params: importBatchId },
  responses: {
    202: { description: "Commit workflow accepted", ...json(ImportBatch) },
    404: { description: "Not found", ...json(ProblemDetails) },
    409: { description: "Import batch cannot be committed", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/imports/{importBatchId}/revert",
  security: secured,
  request: { params: importBatchId },
  responses: {
    202: { description: "Revert workflow accepted", ...json(ImportBatch) },
    404: { description: "Not found", ...json(ProblemDetails) },
    409: { description: "Import batch cannot be reverted", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "delete",
  path: "/v1/imports/{importBatchId}",
  security: secured,
  request: { params: importBatchId },
  responses: {
    204: { description: "Deleted" },
    404: { description: "Not found", ...json(ProblemDetails) },
    409: { description: "Import batch cannot be deleted", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/accounts/{accountId}/archive",
  security: secured,
  request: { params: accountId, headers: idempotencyKeyHeaders },
  responses: {
    204: {
      description: "Archived, or replayed a prior successful archive",
      headers: optionalReplayHeaders
    },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/categories/overview",
  operationId: "getCategoriesOverview",
  security: secured,
  request: { query: CategoriesOverviewQuerySchema },
  responses: {
    200: {
      description: "Categories with monthly spend, rule coverage, and budget metrics",
      ...json(CategoriesOverview)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/categories",
  security: securedByKeyOrCookie,
  request: { query: ListCategoriesQuerySchema },
  responses: { 200: { description: "Categories", ...json(z.array(Category)) }, ...problemResponses }
});
registry.registerPath({
  method: "post",
  path: "/v1/categories",
  security: secured,
  request: { body: json(CreateCategorySchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the created category",
      headers: replayedHeaders,
      ...json(Category)
    },
    201: { description: "Created category", ...json(Category) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "put",
  path: "/v1/categories/{categoryId}",
  security: secured,
  request: {
    params: categoryId,
    body: json(UpdateCategorySchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Updated category, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(Category)
    },
    404: { description: "Category not found", ...json(ProblemDetails) },
    409: { description: "Name or hierarchy conflict", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/categories/{categoryId}/archive",
  security: secured,
  request: { params: categoryId, headers: idempotencyKeyHeaders },
  responses: {
    204: {
      description: "Archived, or replayed a prior successful archive",
      headers: optionalReplayHeaders
    },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/categories/{categoryId}/unarchive",
  security: secured,
  request: { params: categoryId, headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Restored category, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(Category)
    },
    404: { description: "Archived category not found", ...json(ProblemDetails) },
    409: { description: "Active sibling name or parent conflict", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "delete",
  path: "/v1/categories/{categoryId}/permanent",
  security: secured,
  request: { params: categoryId, headers: idempotencyKeyHeaders },
  responses: {
    204: {
      description: "Permanently deleted, or replayed a prior successful delete",
      headers: optionalReplayHeaders
    },
    404: { description: "Category not found", ...json(ProblemDetails) },
    409: { description: "Category is active or still has linked records", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/categories/{categoryId}/group",
  security: secured,
  request: {
    params: categoryId,
    body: json(UpdateCategoryGroupSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Updated category group, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(Category)
    },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/category-rules/overview",
  operationId: "getCategoryRulesOverview",
  security: secured,
  responses: {
    200: {
      description: "Category rules with 90d auto-match rate and unmatched merchants",
      ...json(CategoryRulesOverview)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/category-rules",
  security: secured,
  responses: {
    200: { description: "Category rules", ...json(z.array(CategoryRule)) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/category-rules",
  security: secured,
  request: { body: json(CreateCategoryRuleSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the created category rule",
      headers: replayedHeaders,
      ...json(CategoryRule)
    },
    201: { description: "Created category rule", ...json(CategoryRule) },
    404: { description: "Category not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "delete",
  path: "/v1/category-rules/{ruleId}",
  security: secured,
  request: { params: categoryRuleId, headers: idempotencyKeyHeaders },
  responses: {
    204: {
      description: "Deleted, or replayed a prior successful delete",
      headers: optionalReplayHeaders
    },
    404: { description: "Category rule not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/category-recommendations/query",
  operationId: "queryCategoryRecommendations",
  description:
    "Read-only personal category recommendations for the signed-in user. Has no side effects and does not persist results.",
  security: secured,
  request: { body: json(CategoryRecommendationQuerySchema) },
  responses: {
    200: {
      description: "Deterministic personal category recommendations",
      ...json(CategoryRecommendationResponse)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/transactions",
  operationId: "listTransactions",
  security: secured,
  request: { query: ListTransactionsQuerySchema },
  responses: {
    200: { description: "Transaction page", ...json(TransactionPage) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/transactions/insights",
  operationId: "getTransactionInsights",
  security: secured,
  responses: {
    200: { description: "Current IST-month transaction insights", ...json(TransactionInsights) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/transactions/quick-presets",
  operationId: "getTransactionQuickPresets",
  security: secured,
  responses: {
    200: {
      description: "Frequent recent transaction presets for quick entry",
      ...json(QuickPresetsResponse)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/transactions/overview",
  operationId: "getTransactionsOverview",
  security: secured,
  request: { query: TransactionOverviewQuerySchema },
  responses: {
    200: {
      description:
        "Windowed transaction overview with KPIs, inflow/outflow series, and category mix",
      ...json(TransactionOverviewSchema.meta({ id: "TransactionOverview" }))
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/transactions",
  operationId: "createTransaction",
  security: securedByKeyOrCookie,
  request: {
    body: json(CreateTransactionSchema),
    headers: z.object({ "Idempotency-Key": z.string().uuid() })
  },
  responses: {
    200: { description: "Idempotent replay", ...json(Transaction) },
    201: { description: "Created transaction", ...json(Transaction) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/transactions/{transactionId}",
  operationId: "getTransaction",
  security: secured,
  request: { params: transactionId },
  responses: {
    200: { description: "Transaction", ...json(Transaction) },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/transactions/{transactionId}",
  operationId: "updateTransaction",
  security: secured,
  request: {
    params: transactionId,
    body: json(UpdateTransactionSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Updated transaction, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(Transaction)
    },
    404: { description: "Not found", ...json(ProblemDetails) },
    409: {
      description:
        "Transfer legs require a group-level metadata operation, or idempotency intent conflicts",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/transactions/{transactionId}/reverse",
  operationId: "reverseTransaction",
  security: secured,
  request: { params: transactionId },
  responses: {
    200: {
      description: "Reversal, or natural replay for the already-reversed transaction",
      headers: optionalReplayHeaders,
      ...json(Transaction)
    },
    404: { description: "Not found", ...json(ProblemDetails) },
    409: { description: "Already reversed", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/transactions/{transactionId}/asset-funding",
  operationId: "linkTransactionAssetFunding",
  security: secured,
  request: {
    params: transactionId,
    body: json(LinkTransactionToAssetSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Linked funding, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(AssetFundingMutationResult)
    },
    404: { description: "Transaction or asset not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/asset-fundings/investments",
  operationId: "createInvestmentFunding",
  security: secured,
  request: { body: json(CreateInvestmentTransactionSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Investment funding, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(AssetFundingMutationResult)
    },
    404: { description: "Account or asset not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/asset-fundings/{fundingId}/reverse",
  operationId: "reverseAssetFunding",
  security: secured,
  request: { params: assetFundingId, headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Funding reversal, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(ReverseAssetFundingResult)
    },
    404: { description: "Funding not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/transfers/overview",
  operationId: "getTransfersOverview",
  security: secured,
  request: { query: TransfersOverviewQuerySchema },
  responses: {
    200: {
      description:
        "Transfers overview with moved volume, category split, account corridors, and time-series flow",
      ...json(TransfersOverview)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/transfers",
  operationId: "createTransfer",
  security: secured,
  request: {
    body: json(CreateTransferSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: { description: "Idempotent replay", ...json(Transfer) },
    201: { description: "Created transfer", ...json(Transfer) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/transfers/{transferGroupId}/reverse",
  operationId: "reverseTransfer",
  security: secured,
  request: { params: transferGroupId },
  responses: {
    200: {
      description: "Group reversal, or natural replay keyed by the original transfer group",
      headers: optionalReplayHeaders,
      ...json(TransferReversal)
    },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/assets",
  description:
    "Creating an asset with kind `loan_receivable` is deprecated; use POST /v1/receivables " +
    "instead. For backward compatibility this still atomically creates a matching receivable " +
    "(visible only through /v1/receivables) alongside the legacy asset anchor.",
  security: secured,
  request: { body: json(CreateAssetSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the created asset",
      headers: replayedHeaders,
      ...json(Asset)
    },
    201: { description: "Created asset", ...json(Asset) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/assets",
  security: secured,
  responses: {
    200: { description: "Asset list", ...json(z.array(Asset)) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/assets/overview",
  operationId: "getAssetsOverview",
  security: secured,
  request: { query: AssetsOverviewQuerySchema },
  responses: {
    200: {
      description: "Consolidated assets & net worth overview, history curve, and stale alerts",
      ...json(AssetsOverview)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/assets/market-rates",
  security: secured,
  responses: {
    200: {
      description:
        "Gold API indicative gold and silver spot references. Cached values may be marked stale; they are not dealer buyback or IBJA benchmark quotes.",
      ...json(MarketRates)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/assets/{assetId}",
  security: secured,
  request: { params: assetId },
  responses: {
    200: { description: "Asset detail", ...json(Asset) },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/assets/{assetId}/close",
  security: secured,
  request: { params: assetId, headers: idempotencyKeyHeaders },
  responses: {
    204: {
      description: "Closed, or replayed a prior successful close",
      headers: optionalReplayHeaders
    },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/assets/{assetId}/fundings",
  operationId: "listAssetFundings",
  security: secured,
  request: { params: assetId, query: ListAssetFundingsQuerySchema },
  responses: {
    200: { description: "Asset funding history", ...json(AssetFundingPage) },
    404: { description: "Asset not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/assets/{assetId}/valuations",
  security: secured,
  request: {
    params: assetId,
    body: json(CreateValuationSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Idempotent replay of the created valuation",
      headers: replayedHeaders,
      ...json(Valuation)
    },
    201: { description: "Created valuation", ...json(Valuation) },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/assets/{assetId}/valuations",
  security: secured,
  request: { params: assetId },
  responses: {
    200: { description: "Valuations", ...json(ValuationPage) },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/assets/{assetId}/market-link",
  operationId: "getAssetMarketLink",
  security: secured,
  request: { params: assetId },
  responses: {
    200: { description: "Active market-instrument link", ...json(AssetMarketLink) },
    404: { description: "Asset or market link not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/assets/{assetId}/market-link",
  operationId: "setAssetMarketLink",
  security: secured,
  request: {
    params: assetId,
    body: json(CreateAssetMarketLinkRequestSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Idempotent replay of the active market-instrument link",
      headers: replayedHeaders,
      ...json(AssetMarketLink)
    },
    201: { description: "Created or revised market-instrument link", ...json(AssetMarketLink) },
    404: { description: "Asset not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/assets/{assetId}/position-events",
  operationId: "listAssetPositionEvents",
  security: secured,
  request: { params: assetId, query: ListAssetPositionEventsQuerySchema },
  responses: {
    200: {
      description: "Cursor-paginated position event history",
      ...json(AssetPositionEventPage)
    },
    404: { description: "Asset not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/assets/{assetId}/position-events",
  operationId: "createAssetPositionEvent",
  security: secured,
  request: {
    params: assetId,
    body: json(CreateManualAssetPositionEventSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Idempotent replay of the created position event",
      headers: replayedHeaders,
      ...json(AssetPositionEvent)
    },
    201: { description: "Created append-only position event", ...json(AssetPositionEvent) },
    404: { description: "Asset not found", ...json(ProblemDetails) },
    409: {
      description: "Asset market link is required, or idempotency intent conflicts",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/assets/{assetId}/position-events/{eventId}/reversals",
  operationId: "reverseAssetPositionEvent",
  security: secured,
  request: { params: assetAndPositionEventId, headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the position-event reversal",
      headers: replayedHeaders,
      ...json(ReverseAssetPositionEventResult)
    },
    201: {
      description: "Created append-only reversal event",
      ...json(ReverseAssetPositionEventResult)
    },
    404: { description: "Asset or position event not found", ...json(ProblemDetails) },
    409: {
      description:
        "Position event is already reversed, not reversible, or idempotency intent conflicts",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/net-worth",
  security: secured,
  responses: {
    200: { description: "Net worth summary", ...json(NetWorth) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/receivables",
  operationId: "listReceivables",
  security: secured,
  request: { query: ListReceivablesQuerySchema },
  responses: {
    200: { description: "Receivables page", ...json(ReceivablePage) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/receivables",
  operationId: "createReceivable",
  security: secured,
  request: { body: json(CreateReceivableSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the created receivable",
      headers: replayedHeaders,
      ...json(ReceivableMutationResult)
    },
    201: { description: "Created receivable", ...json(ReceivableMutationResult) },
    404: { description: "Linked account not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/receivables/summary",
  operationId: "getReceivableSummary",
  security: secured,
  responses: {
    200: { description: "Global receivable totals", ...json(ReceivableSummary) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/receivables/overview",
  operationId: "getReceivablesOverview",
  security: secured,
  responses: {
    200: {
      description:
        "Receivables overview with aging buckets, recovery rate, counterparty breakdown, and 30-day repayment velocity",
      ...json(ReceivablesOverview)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/receivables/{receivableId}",
  operationId: "getReceivable",
  security: secured,
  request: { params: receivableId },
  responses: {
    200: { description: "Receivable with derived totals", ...json(Receivable) },
    404: { description: "Receivable not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/receivables/{receivableId}",
  operationId: "updateReceivable",
  security: secured,
  request: {
    params: receivableId,
    body: json(UpdateReceivableMetadataSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Updated receivable, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(Receivable)
    },
    404: { description: "Receivable not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/receivables/{receivableId}/events",
  operationId: "listReceivableEvents",
  security: secured,
  request: { params: receivableId, query: ListReceivableEventsQuerySchema },
  responses: {
    200: { description: "Receivable event history", ...json(ReceivableEventPage) },
    404: { description: "Receivable not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/receivables/{receivableId}/repayments",
  operationId: "recordReceivableRepayment",
  security: secured,
  request: {
    params: receivableId,
    body: json(RecordReceivableRepaymentSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Idempotent replay of the recorded repayment",
      headers: replayedHeaders,
      ...json(ReceivableMutationResult)
    },
    201: { description: "Repayment recorded", ...json(ReceivableMutationResult) },
    404: {
      description: "Receivable, account, or linked transaction not found",
      ...json(ProblemDetails)
    },
    409: {
      description: "Overpayment, ineligible transaction, or idempotency intent conflict",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/receivables/{receivableId}/corrections",
  operationId: "createReceivableCorrection",
  security: secured,
  request: {
    params: receivableId,
    body: json(CreateReceivableCorrectionSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Idempotent replay of the created correction",
      headers: replayedHeaders,
      ...json(ReceivableMutationResult)
    },
    201: { description: "Correction recorded", ...json(ReceivableMutationResult) },
    404: { description: "Receivable not found", ...json(ProblemDetails) },
    409: {
      description: "Correction would underflow outstanding balance, or idempotency intent conflict",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/reports/overview",
  operationId: "getReportsOverview",
  security: secured,
  request: { query: ReportsOverviewQuerySchema },
  responses: {
    200: {
      description: "Monthly report with MoM deltas, rolling averages, and variance",
      ...json(ReportsOverview)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/reports/monthly/{month}",
  security: secured,
  request: { params: month },
  responses: {
    200: { description: "Monthly report", ...json(MonthlyReport) },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/export/preview",
  operationId: "getExportPreview",
  security: secured,
  request: { query: ExportCsvQuerySchema },
  responses: {
    200: {
      description: "CSV export preview metrics (row count, date span, totals)",
      ...json(ExportPreview)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/export/csv",
  security: secured,
  request: { query: ExportCsvQuerySchema },
  responses: {
    200: {
      description: "Posted transactions as a formula-injection-safe CSV attachment",
      headers: z.object({
        "Content-Disposition": z.literal('attachment; filename="treasury-ops-export.csv"')
      }),
      content: {
        "text/csv; charset=utf-8": { schema: z.string() }
      }
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/profile",
  security: secured,
  responses: {
    200: { description: "Current user profile", ...json(UserProfile) },
    404: { description: "Profile not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "patch",
  path: "/v1/profile",
  security: secured,
  request: { body: json(UserProfileUpdateSchema) },
  responses: {
    200: { description: "Updated user profile", ...json(UserProfile) },
    404: { description: "Profile not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/profile/overview",
  security: secured,
  responses: {
    200: {
      description: "Workspace summary counts and settings setup checklist",
      ...json(ProfileOverview)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/profile/activity",
  security: secured,
  request: { query: ListProfileActivityQuerySchema },
  responses: {
    200: {
      description: "Cursor-paginated recent account audit activity",
      ...json(ProfileActivityPage)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/financial-profile",
  security: secured,
  responses: {
    200: {
      description: "Salary and work profile state, or an explicit unconfigured setup state",
      ...json(FinancialProfileState)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/financial-profile",
  security: secured,
  request: { body: json(FinancialProfileUpdateSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Saved work profile, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(FinancialProfile)
    },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/financial-profile/salary-versions",
  security: secured,
  request: { query: ListSalaryVersionsQuerySchema },
  responses: {
    200: {
      description: "Salary version history, newest effective date first",
      ...json(SalaryVersionPage)
    },
    400: { description: "Invalid cursor", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/financial-profile/salary-versions",
  security: secured,
  request: { body: json(CreateSalaryVersionSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the appended salary version",
      headers: replayedHeaders,
      ...json(SalaryVersion)
    },
    201: { description: "Appended salary version", ...json(SalaryVersion) },
    ...idempotencyConflictResponse,
    ...problemResponses,
    409: {
      description:
        "A salary version already exists for this effective date, or the idempotency key was reused with a different request intent",
      ...json(ProblemDetails)
    }
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/financial-profile/salary-statistics",
  security: secured,
  request: { query: SalaryStatisticsQuerySchema },
  responses: {
    200: {
      description: "Derived net-salary statistics for the effective salary version",
      ...json(SalaryStatistics)
    },
    ...problemResponses,
    422: {
      description: "Validation failed, or the salary and work profile has not been set up yet",
      ...json(ProblemDetails)
    }
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/financial-profile/protection",
  security: secured,
  responses: {
    200: {
      description:
        "Protection state: the effective snapshot, any future-dated snapshot, and explicit per-cover states. An unconfigured user gets configured=false, never a safe default.",
      ...json(ProtectionState)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "put",
  path: "/v1/financial-profile/protection",
  security: secured,
  request: { body: json(UpsertProtectionSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the appended protection snapshot",
      headers: replayedHeaders,
      ...json(ProtectionSnapshot)
    },
    201: {
      description: "Appended effective-dated protection snapshot",
      ...json(ProtectionSnapshot)
    },
    ...idempotencyConflictResponse,
    ...problemResponses,
    409: {
      description:
        "A protection snapshot already exists for this effective date, or the idempotency key was reused with a different request intent",
      ...json(ProblemDetails)
    }
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/financial-profile/debts",
  security: secured,
  request: { query: ListDeclaredDebtsQuerySchema },
  responses: {
    200: {
      description:
        "Declared debts, newest first, defaulting to active. Linked debts derive their outstanding amount from the linked loan-liability asset's latest valuation; declared amounts are flagged as estimates.",
      ...json(DeclaredDebtPage)
    },
    400: { description: "Invalid cursor", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/financial-profile/debts",
  security: secured,
  request: { body: json(CreateDeclaredDebtSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the declared debt",
      headers: replayedHeaders,
      ...json(DeclaredDebt)
    },
    201: { description: "Declared debt", ...json(DeclaredDebt) },
    404: {
      description: "The asset to link is not an open loan liability owned by this user",
      ...json(ProblemDetails)
    },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/financial-profile/debts/{debtId}",
  security: secured,
  request: {
    params: declaredDebtId,
    body: json(UpdateDeclaredDebtSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description:
        "Updated debt metadata, or the same debt resolved. Resolving removes the debt from active planning checks; it moves no money and changes no asset.",
      headers: optionalReplayHeaders,
      ...json(DeclaredDebt)
    },
    404: { description: "Declared debt not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses,
    409: {
      description:
        "The debt is already resolved, its amount is derived from a linked asset, or the idempotency key was reused with a different request intent",
      ...json(ProblemDetails)
    }
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/financial-profile/diagnostic",
  security: secured,
  request: { query: FinancialDiagnosticQuerySchema },
  responses: {
    200: {
      description:
        "Composed server-authoritative financial readiness diagnostic measuring data completeness and available capabilities",
      ...json(FinancialDiagnostic)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/recurring",
  security: secured,
  responses: {
    200: { description: "Recurring rules", ...json(z.array(RecurringRule)) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/recurring/detected",
  security: secured,
  request: { query: detectedStreamsQuery },
  responses: {
    200: {
      description: "Pending detected recurring streams, newest first",
      ...json(DetectedStreamPage)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/recurring/detected/{streamId}/accept",
  security: secured,
  request: {
    params: detectedStreamId,
    body: json(AcceptDetectedStreamSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Accepted recurring rule or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(RecurringRule)
    },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/recurring/detected/{streamId}/reject",
  security: secured,
  request: {
    params: detectedStreamId,
    body: json(RejectDetectedStreamSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Rejected stream decision or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(DetectedStreamReview)
    },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/recurring/stats",
  security: secured,
  responses: {
    200: {
      description: "Recurring rule statistics with 30-day and rolling 12-month forecasts",
      ...json(RecurringStats)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/recurring/overview",
  security: secured,
  responses: {
    200: {
      description:
        "Consolidated recurring workspace overview with rules, stats, detected streams, reconciliations, cadence/category mix, and upcoming 30-day schedule",
      ...json(RecurringOverview)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/recurring",
  security: secured,
  request: { body: json(CreateRecurringRuleSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the created recurring rule",
      headers: replayedHeaders,
      ...json(RecurringRule)
    },
    201: { description: "Created recurring rule", ...json(RecurringRule) },
    404: { description: "Account or category not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/recurring/{ruleId}",
  security: secured,
  request: {
    params: recurringRuleId,
    body: json(UpdateRecurringRuleSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Updated recurring rule, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(RecurringRule)
    },
    404: { description: "Recurring rule, account, or category not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/recurring/occurrences/outstanding",
  security: secured,
  responses: {
    200: {
      description: "Outstanding (expected/missed) occurrences across all manual-post rules",
      ...json(z.array(RecurringOccurrence))
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/recurring/{ruleId}/occurrences",
  security: secured,
  request: { params: recurringRuleId, query: ListRecurringOccurrencesQuerySchema },
  responses: {
    200: {
      description: "Occurrence history for a manual-post recurring rule",
      ...json(RecurringOccurrencePage)
    },
    404: { description: "Recurring rule not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/recurring/{ruleId}/occurrences/{occurrenceId}/link-payment",
  security: secured,
  request: {
    params: recurringRuleAndOccurrenceId,
    body: json(LinkRecurringOccurrencePaymentSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Confirmed occurrence, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(RecurringOccurrence)
    },
    404: {
      description: "Recurring rule, occurrence, or transaction not found",
      ...json(ProblemDetails)
    },
    409: {
      description: "Transaction is not an eligible source, or the occurrence is already confirmed",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/recurring/reconciliations",
  security: secured,
  request: { query: ListRecurringReconciliationsQuerySchema },
  responses: {
    200: {
      description: "Pending recurring reconciliations awaiting review",
      ...json(z.array(RecurringReconciliationReviewItem))
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/recurring/reconciliations/{id}/resolve",
  security: secured,
  request: {
    params: recurringReconciliationId,
    body: json(ResolveRecurringReconciliationSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Resolved reconciliation, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(RecurringReconciliation)
    },
    404: { description: "Recurring reconciliation not found", ...json(ProblemDetails) },
    409: {
      description: "Already resolved, or idempotency key reused for a different request",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/spending-warnings/overview",
  operationId: "getSpendingWarningsOverview",
  security: secured,
  responses: {
    200: {
      description: "Active spending warnings summary metrics, category spikes, and coverage",
      ...json(SpendingWarningsOverview)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/spending-warnings",
  security: secured,
  request: { query: ListSpendingWarningsQuerySchema },
  responses: {
    200: {
      description: "Active spending warnings and analysis coverage",
      ...json(SpendingWarningPage)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/spending-warnings/{warningId}/dismiss",
  security: secured,
  request: { params: spendingWarningId, headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Dismissed warning, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(DismissSpendingWarningResponse)
    },
    404: { description: "Not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/imports",
  security: secured,
  request: {
    body: {
      content: {
        "multipart/form-data": {
          schema: z.object({
            file: z.string().describe("CSV statement file to upload (binary)"),
            accountId: z.string().describe("Account ID to import to"),
            mapping: z.string().describe("JSON string containing ColumnMapping"),
            reconciliation: z
              .string()
              .optional()
              .describe("JSON statement range and balance-column metadata")
          })
        }
      }
    }
  },
  responses: {
    202: { description: "Import parse workflow accepted", ...json(ImportBatch) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/goals/overview",
  operationId: "getGoalsOverview",
  security: secured,
  request: { query: GoalFeasibilityQuerySchema },
  responses: {
    200: {
      description:
        "Consolidated goals overview: active/achieved goals, all plans, feasibility report, safety buffer, and timeline",
      ...json(GoalsOverview)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/goals/feasibility",
  security: secured,
  request: { query: GoalFeasibilityQuerySchema },
  responses: {
    200: {
      description: "Goal feasibility report and deterministic scenarios",
      ...json(GoalFeasibilityReport)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/goals",
  security: secured,
  request: { query: ListGoalsQuerySchema },
  responses: {
    200: { description: "Goals with live progress", ...json(z.array(Goal)) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/goals",
  security: secured,
  request: { body: json(CreateGoalSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the created goal",
      headers: replayedHeaders,
      ...json(Goal)
    },
    201: { description: "Created goal", ...json(Goal) },
    404: { description: "Linked account not found", ...json(ProblemDetails) },
    409: {
      description: "Funding source already assigned, or idempotency intent conflicts",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/goals/reorder",
  security: secured,
  request: {
    body: json(ReorderGoalsSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    204: {
      description: "Goals reordered, or idempotent replay",
      headers: optionalReplayHeaders
    },
    409: {
      description: "Order is invalid, or idempotency intent conflicts",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/goals/{goalId}",
  security: secured,
  request: { params: goalId },
  responses: {
    200: { description: "Goal with live progress", ...json(Goal) },
    404: { description: "Goal not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/goals/{goalId}",
  security: secured,
  request: {
    params: goalId,
    body: json(UpdateGoalSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Updated goal, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(Goal)
    },
    404: { description: "Goal not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/goals/{goalId}/abandon",
  security: secured,
  request: { params: goalId, headers: idempotencyKeyHeaders },
  responses: {
    204: {
      description: "Goal abandoned, or idempotent replay",
      headers: optionalReplayHeaders
    },
    404: { description: "Active goal not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/goals/{goalId}/plan",
  security: secured,
  request: { params: goalId },
  responses: {
    200: { description: "Goal contribution plan", ...json(GoalPlan) },
    404: { description: "Goal not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/goals/{goalId}/contributions",
  security: secured,
  request: { params: goalId },
  responses: {
    200: { description: "Goal contributions list", ...json(z.array(GoalContribution)) },
    404: { description: "Goal not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/goals/{goalId}/contributions",
  security: secured,
  request: {
    params: goalId,
    body: json(CreateGoalContributionSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Goal with updated progress after contribution recorded, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(Goal)
    },
    404: { description: "Goal not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/budgets/overview",
  operationId: "getBudgetsOverview",
  security: secured,
  request: { query: BudgetsOverviewQuerySchema },
  responses: {
    200: {
      description:
        "Monthly budget overview, calendar pace summary, category bars, and 6-month adherence trend",
      ...json(BudgetsOverviewResponse)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/budgets",
  security: secured,
  request: { query: ListBudgetsQuerySchema },
  responses: {
    200: { description: "Budget page with live progress and overview totals", ...json(BudgetPage) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "put",
  path: "/v1/budgets/{categoryId}",
  security: secured,
  request: {
    params: categoryId,
    body: json(UpsertBudgetSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Created, updated, restored budget configuration, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(Budget)
    },
    404: { description: "Category not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/budgets/{budgetId}/archive",
  security: secured,
  request: { params: budgetId, headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Archived budget configuration, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(Budget)
    },
    404: { description: "Budget not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/api-keys",
  security: secured,
  request: { body: json(CreateApiKeySchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the created API key (raw key shown once)",
      headers: replayedHeaders,
      ...json(CreateApiKeyResponseSchema)
    },
    201: {
      description: "Created API key (raw key shown once)",
      ...json(CreateApiKeyResponseSchema)
    },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/api-keys",
  security: secured,
  responses: {
    200: { description: "API keys", ...json(z.array(ApiKeySchema)) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/api-keys/{keyId}",
  security: secured,
  request: { params: z.object({ keyId: z.string() }), body: json(UpdateApiKeySchema) },
  responses: { 200: { description: "Updated API key", ...json(ApiKeySchema) }, ...problemResponses }
});
registry.registerPath({
  method: "delete",
  path: "/v1/api-keys/{keyId}",
  security: secured,
  request: { params: z.object({ keyId: z.string() }) },
  responses: { 204: { description: "API key revoked" }, ...problemResponses }
});

registry.registerPath({
  method: "get",
  path: "/v1/dashboard/summary",
  security: secured,
  responses: {
    200: { description: "Home dashboard summary", ...json(DashboardSummary) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/recent-activity",
  security: secured,
  request: { query: RecentActivityQuerySchema },
  responses: {
    200: { description: "Most recent posted transactions", ...json(z.array(RecentActivityItem)) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/stats",
  security: secured,
  request: { query: DashboardStatsQuerySchema },
  responses: {
    200: {
      description: "Spent/income/savingsRate/netWorth stat cards with trend",
      ...json(DashboardStats)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/cashflow",
  security: secured,
  request: { query: CashflowQuerySchema },
  responses: {
    200: {
      description: "Income/expense buckets over the requested range",
      ...json(CashflowResponse)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/insights/overview",
  operationId: "getInsightsOverview",
  security: secured,
  responses: {
    200: {
      description:
        "Behavioral spending insights digest: MoM delta, weekday vs weekend burn, and merchant creep",
      ...json(InsightsOverview)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/insights/cash-flow-forecast",
  security: secured,
  request: { query: CashflowForecastQuerySchema },
  responses: {
    200: {
      description:
        "Latest immutable, read-only cash-flow forecast snapshot; null while worker evidence is unavailable",
      ...json(CashflowForecastSnapshot.nullable())
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/insights/cash-flow-forecast/overview",
  security: secured,
  request: { query: CashflowForecastQuerySchema },
  responses: {
    200: {
      description:
        "Read-only cash-flow overview: latest snapshot for the horizon, daily projected path with range, scheduled events, and projection trend; status=pending until the worker has produced a snapshot",
      ...json(CashflowForecastOverview)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/insights/cash-flow-forecast/recompute",
  security: secured,
  request: { headers: idempotencyKeyHeaders },
  responses: {
    202: {
      description:
        "On-demand forecast recompute queued for the worker; replays with the same Idempotency-Key collapse onto one job",
      ...json(CashflowForecastRecomputeResponse)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/monthly-spending",
  security: secured,
  responses: {
    200: {
      description: "Current IST calendar-month spending with daily and elapsed weekly buckets",
      ...json(MonthlySpending)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/top-spending",
  security: secured,
  request: { query: TopSpendingQuerySchema },
  responses: {
    200: {
      description: "Top spending categories over the requested range",
      ...json(z.array(TopSpendingItem))
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/spend-mix",
  security: secured,
  request: { query: SpendMixQuerySchema },
  responses: {
    200: { description: "Essential vs. lifestyle spend split", ...json(SpendMix) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/investments",
  security: secured,
  responses: {
    200: {
      description: "Investment/fixed-deposit valuation rollup",
      ...json(DashboardInvestments)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/recurring-forecast",
  security: secured,
  request: { query: RecurringForecastQuerySchema },
  responses: {
    200: {
      description: "Upcoming recurring in/out forecast over the requested range",
      ...json(RecurringForecast)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/salary-pulse",
  security: secured,
  request: { query: DashboardPeriodQuerySchema },
  responses: {
    200: {
      description: "Monthly salary allocation, savings, investments, and remaining safe spend",
      ...json(SalaryPulse)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/cards-overview",
  security: secured,
  request: { query: DashboardPeriodQuerySchema },
  responses: {
    200: {
      description:
        "Per-credit-card monthly spend, sparklines, 6-month trend, and latest bill status",
      ...json(CardsOverview)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/monthly-pace",
  security: secured,
  request: { query: DashboardPeriodQuerySchema },
  responses: {
    200: {
      description: "Cumulative daily spend pace compared against the previous IST calendar month",
      ...json(MonthlyPace)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/investment-pulse",
  security: secured,
  request: { query: DashboardPeriodQuerySchema },
  responses: {
    200: {
      description: "6-month monthly investment contributions and portfolio allocation",
      ...json(InvestmentPulse)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/lifetime-stats",
  security: secured,
  responses: {
    200: {
      description:
        "All-time lifetime earnings, salary progression, freelance income, yearly breakdown, top categories, and records",
      ...json(LifetimeStats)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/dashboard/spending-quotes",
  security: secured,
  request: { query: DashboardPeriodQuerySchema },
  responses: {
    200: {
      description:
        "Daily curated spending-reduction quotes paired with personalized top-drain compounding context",
      ...json(SpendingQuotesResponse)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/retirement/baseline",
  security: secured,
  responses: {
    200: {
      description:
        "Salary, current invested corpus, essential burn, and suggested simulation defaults for retirement planning",
      ...json(RetirementBaseline)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/retirement/simulate",
  security: secured,
  request: { body: json(RetirementSimulateRequestSchema) },
  responses: {
    200: {
      description:
        "Projected corpus growth, passive income, financial independence horizon, and savings-rate comparison matrix",
      ...json(RetirementSimulateResponse)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/metrics",
  security: secured,
  responses: {
    200: {
      description: "Prometheus text exposition for backend runtime health",
      content: { "text/plain": { schema: z.string() } }
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "patch",
  path: "/v1/accounts/{accountId}/credit-card-config",
  security: secured,
  request: {
    params: accountId,
    headers: idempotencyKeyHeaders,
    body: json(CreditCardConfigInputSchema)
  },
  responses: {
    200: {
      description: "Configured credit-card cycle, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(Account)
    },
    404: { description: "Account not found", ...json(ProblemDetails) },
    409: { description: "Account is not a credit card", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/bills",
  security: secured,
  request: { query: ListBillsQuerySchema },
  responses: {
    200: { description: "Credit-card bill page", ...json(BillPage) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/bills/overview",
  security: secured,
  responses: {
    200: {
      description:
        "Credit-card bills overview with cycle dues, card utilization, 6-month trend, and reconciliation rate",
      ...json(BillsOverview)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/bills/{billId}",
  security: secured,
  request: { params: billId },
  responses: {
    200: { description: "Credit-card bill detail", ...json(BillDetail) },
    404: { description: "Bill not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/bills/{billId}/statement",
  security: secured,
  request: {
    params: billId,
    headers: idempotencyKeyHeaders,
    body: {
      content: {
        "multipart/form-data": {
          schema: z.object({
            file: z.string().describe("Issuer CSV statement file to upload (binary)"),
            mapping: z.string().describe("JSON string containing ColumnMapping")
          })
        }
      }
    }
  },
  responses: {
    200: {
      description: "Idempotent statement-upload replay",
      headers: replayedHeaders,
      ...json(BillStatementUpload)
    },
    201: { description: "Statement accepted for parsing", ...json(BillStatementUpload) },
    404: { description: "Bill not found", ...json(ProblemDetails) },
    409: { description: "Bill is already reconciled", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/bills/{billId}/statement/rows",
  security: secured,
  request: { params: billId, query: ListBillStatementRowsQuerySchema },
  responses: {
    200: { description: "Statement reconciliation rows", ...json(BillStatementRowPage) },
    404: { description: "Bill or statement not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "patch",
  path: "/v1/bills/{billId}/statement/rows/{rowId}",
  security: secured,
  request: {
    params: billAndRowId,
    headers: idempotencyKeyHeaders,
    body: json(UpdateBillStatementRowSchema)
  },
  responses: {
    200: {
      description: "Updated reconciliation row, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(BillStatementRow)
    },
    404: { description: "Bill, statement, row, or transaction not found", ...json(ProblemDetails) },
    409: { description: "Statement cannot be changed", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/bills/{billId}/statement/acknowledge-extra",
  security: secured,
  request: {
    params: billId,
    headers: idempotencyKeyHeaders,
    body: json(AcknowledgeExtraTransactionSchema)
  },
  responses: {
    200: {
      description: "Updated extra-ledger acknowledgement, or replay",
      headers: optionalReplayHeaders,
      ...json(BillStatementUpload)
    },
    404: { description: "Bill, statement, or transaction not found", ...json(ProblemDetails) },
    409: { description: "Statement cannot be changed", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/bills/{billId}/statement/reconcile",
  security: secured,
  request: { params: billId, headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Reconciled bill, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(CreditCardBill)
    },
    404: { description: "Bill or statement not found", ...json(ProblemDetails) },
    409: { description: "Statement is not ready or has unresolved rows", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/bills/{billId}/pay",
  security: secured,
  request: {
    params: billId,
    headers: idempotencyKeyHeaders,
    body: json(PayCreditCardBillSchema)
  },
  responses: {
    200: {
      description: "Bill payment, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(BillPaymentResult)
    },
    404: { description: "Bill or payment account not found", ...json(ProblemDetails) },
    409: {
      description: "Bill is unreconciled, paid, or would be overpaid",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/credit-card-payments",
  security: secured,
  request: {
    headers: idempotencyKeyHeaders,
    body: json(CreateCreditCardPaymentSchema)
  },
  responses: {
    200: {
      description:
        "Existing expense linked to a credit-card account, with optional bill attribution, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(CreditCardPaymentResult)
    },
    404: { description: "Transaction, bill, or account not found", ...json(ProblemDetails) },
    409: {
      description:
        "Transaction is ineligible, target account or bill does not match, or the bill would be overpaid",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/bills/{billId}/link-payment",
  security: secured,
  request: {
    params: billId,
    headers: idempotencyKeyHeaders,
    body: json(LinkBillPaymentSchema)
  },
  responses: {
    200: {
      description: "Bill payment linked to an existing transaction, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(BillPaymentResult)
    },
    404: { description: "Bill or transaction not found", ...json(ProblemDetails) },
    409: {
      description: "Transaction is not an eligible payment source, or the bill would be overpaid",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/pending-transactions",
  operationId: "createPendingTransaction",
  security: securedByKeyOrCookie,
  request: { body: json(CreatePendingTransactionSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the created pending transaction",
      headers: replayedHeaders,
      ...json(PendingTransaction)
    },
    201: { description: "Created pending transaction", ...json(PendingTransaction) },
    404: { description: "Account not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});
registry.registerPath({
  method: "get",
  path: "/v1/pending-transactions",
  operationId: "listPendingTransactions",
  security: secured,
  request: { query: ListPendingTransactionsQuerySchema },
  responses: {
    200: { description: "Pending transactions page", ...json(z.array(PendingTransaction)) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/pending-transactions/{id}/confirm",
  operationId: "confirmPendingTransaction",
  security: secured,
  request: {
    params: pendingTransactionId,
    body: json(ConfirmPendingTransactionSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Pending transaction confirmed into a real transaction",
      ...json(PendingTransaction)
    },
    404: { description: "Pending transaction not found", ...json(ProblemDetails) },
    409: { description: "Pending transaction was already dismissed", ...json(ProblemDetails) },
    ...problemResponses
  }
});
registry.registerPath({
  method: "post",
  path: "/v1/pending-transactions/{id}/dismiss",
  operationId: "dismissPendingTransaction",
  security: secured,
  request: { params: pendingTransactionId, headers: idempotencyKeyHeaders },
  responses: {
    204: {
      description: "Pending transaction dismissed, or idempotent replay",
      headers: optionalReplayHeaders
    },
    404: { description: "Pending transaction not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/review-inbox",
  security: secured,
  request: { query: ListReviewInboxQuerySchema },
  responses: {
    200: {
      description: "Prioritized list of review inbox items",
      ...json(ReviewInboxPage)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/review-inbox/summary",
  security: secured,
  responses: {
    200: {
      description: "Summary counts and urgency statistics for the review inbox",
      ...json(ReviewInboxSummary)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/review-inbox/sync",
  security: secured,
  responses: {
    200: {
      description: "Triggered synchronization of review items",
      ...json(z.object({ syncedCount: z.number().int() }))
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/review-inbox/{id}/dismiss",
  security: secured,
  request: {
    params: reviewItemId,
    headers: idempotencyKeyHeaders,
    body: {
      content: {
        "application/json": {
          schema: DismissReviewItemRequestSchema
        }
      }
    }
  },
  responses: {
    200: {
      description: "Dismissed review item",
      headers: optionalReplayHeaders,
      ...json(DismissReviewItemResponse)
    },
    404: { description: "Review item not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/review-inbox/{id}/feedback",
  security: secured,
  request: {
    params: reviewItemId,
    headers: idempotencyKeyHeaders,
    body: {
      content: {
        "application/json": {
          schema: SubmitReviewFeedbackRequestSchema
        }
      }
    }
  },
  responses: {
    200: {
      description: "Resolved review item with user feedback",
      headers: optionalReplayHeaders,
      ...json(SubmitReviewFeedbackResponse)
    },
    404: { description: "Review item not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/safety-buffer",
  security: secured,
  responses: {
    200: { description: "Current safety buffer state and preferences", ...json(SafetyBufferState) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/safety-buffer",
  security: secured,
  request: { body: json(CreateSafetyBufferPreferenceSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the safety buffer preference",
      headers: replayedHeaders,
      ...json(SafetyBufferPreference)
    },
    201: {
      description: "Created safety buffer preference version",
      ...json(SafetyBufferPreference)
    },
    404: { description: "Linked emergency fund goal not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/safety-buffer/versions",
  security: secured,
  request: {
    query: z.object({
      cursor: z.string().optional(),
      limit: z.coerce.number().int().min(1).max(200).default(50).optional()
    })
  },
  responses: {
    200: { description: "Safety buffer version history", ...json(SafetyBufferVersionPage) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/financial-safety/essential-burn",
  security: secured,
  request: { query: EssentialBurnQuerySchema },
  responses: {
    200: {
      description: "Trailing essential burn baseline derived from append-only ledger history",
      ...json(EssentialBurnResponse)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/financial-safety/reserve-sources",
  operationId: "listReserveSources",
  security: secured,
  request: { query: ListReserveSourcesQuerySchema },
  responses: {
    200: {
      description:
        "Every account/asset candidate the user owns, with its current classification (if any) and evaluated eligibility",
      ...json(ReserveSourcePage)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "put",
  path: "/v1/financial-safety/reserve-sources/{sourceKind}/{sourceId}",
  operationId: "updateReserveSource",
  security: secured,
  request: {
    params: reserveSourceKindAndId,
    body: json(UpdateReserveSourceSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Updated reserve source classification, or idempotent replay",
      headers: optionalReplayHeaders,
      ...json(ReserveSource)
    },
    404: { description: "Source not found for this tenant", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/financial-safety/reserves",
  operationId: "getReserves",
  security: secured,
  request: { query: ReserveSummaryQuerySchema },
  responses: {
    200: {
      description:
        "Canonical current reserve totals -- instant/T+1/locked/total eligible -- evaluated fresh from account balances and asset valuations",
      ...json(ReserveSummary)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/financial-safety/evaluation",
  operationId: "getSafetyEvaluation",
  security: secured,
  request: { query: SafetyEvaluationQuerySchema },
  responses: {
    200: {
      description:
        "Composed Safety Evaluation and runway. Returns a matching persisted snapshot when one exists for the current inputs, otherwise a live result with evaluationId null. Never mutates state.",
      ...json(SafetyEvaluation)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/financial-safety/evaluations/refresh",
  operationId: "refreshSafetyEvaluation",
  security: secured,
  request: { body: json(SafetyEvaluationRefreshRequestSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of the refreshed Safety Evaluation",
      headers: replayedHeaders,
      ...json(SafetyEvaluation)
    },
    201: {
      description:
        "Persisted a new immutable Safety Evaluation, or returned the existing one matching identical inputs",
      ...json(SafetyEvaluation)
    },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/assets/market-linked",
  operationId: "createMarketLinkedAsset",
  security: secured,
  request: {
    body: json(CreateMarketLinkedAssetSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Idempotent replay of the market-linked asset creation",
      headers: replayedHeaders,
      ...json(MarketLinkedAssetCreationResult)
    },
    201: {
      description: "Created asset, active market link, and opening position atomically",
      ...json(MarketLinkedAssetCreationResult)
    },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/assets/{assetId}/position",
  operationId: "getAssetCurrentPosition",
  security: secured,
  request: { params: assetId },
  responses: {
    200: {
      description: "Current position replayed from append-only events",
      ...json(AssetCurrentPosition)
    },
    404: { description: "Asset not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/assets/instruments",
  operationId: "searchMarketInstruments",
  security: secured,
  request: { query: ListMarketInstrumentsQuerySchema },
  responses: {
    200: {
      description: "Search and discover market instruments",
      ...json(MarketInstrumentPageSchema)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/assets/{assetId}/market-valuation",
  operationId: "getAssetMarketValuation",
  security: secured,
  request: { params: assetId },
  responses: {
    200: {
      description: "Market valuation details and quote freshness for an asset",
      ...json(AssetMarketValuationDetailsSchema)
    },
    404: { description: "Asset not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/assets/{assetId}/market-refreshes",
  operationId: "refreshAssetMarketQuote",
  security: secured,
  request: {
    params: assetId,
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Trigger market quote refresh for an asset",
      ...json(AssetMarketValuationDetailsSchema)
    },
    404: { description: "Asset not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/assets/{assetId}/disposal-estimates",
  operationId: "estimateAssetDisposal",
  security: secured,
  request: {
    params: assetId,
    headers: idempotencyKeyHeaders,
    body: json(EstimateDisposalRequestSchema)
  },
  responses: {
    200: {
      description: "FIFO disposal tax and realization estimate",
      ...json(DisposalEstimateResultSchema)
    },
    404: { description: "Asset not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/portfolio-imports/cas",
  operationId: "uploadPortfolioImportCas",
  security: secured,
  request: {
    headers: idempotencyKeyHeaders
  },
  responses: {
    202: {
      description: "CAS statement uploaded and queued for parsing",
      ...json(PortfolioImportBatchSchema)
    },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/portfolio-imports",
  operationId: "listPortfolioImports",
  security: secured,
  responses: {
    200: {
      description: "List user portfolio import batches",
      ...json(z.array(PortfolioImportBatchSchema))
    },
    ...problemResponses
  }
});

const batchIdParams = z.object({ batchId: PortfolioImportBatchIdSchema });
const rowIdParams = z.object({
  batchId: PortfolioImportBatchIdSchema,
  rowId: PortfolioImportRowIdSchema
});

registry.registerPath({
  method: "get",
  path: "/v1/portfolio-imports/{batchId}",
  operationId: "getPortfolioImportBatch",
  security: secured,
  request: { params: batchIdParams },
  responses: {
    200: {
      description: "Portfolio import batch status and summary",
      ...json(PortfolioImportBatchSchema)
    },
    404: { description: "Batch not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "delete",
  path: "/v1/portfolio-imports/{batchId}",
  operationId: "deletePortfolioImportBatch",
  security: secured,
  request: {
    params: batchIdParams,
    headers: idempotencyKeyHeaders
  },
  responses: {
    204: { description: "Discarded an uncommitted portfolio import batch" },
    409: {
      description: "Batch state or idempotency-key conflict",
      ...json(ProblemDetails)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/portfolio-imports/{batchId}/rows",
  operationId: "listPortfolioImportRows",
  security: secured,
  request: {
    params: batchIdParams,
    query: z.object({
      cursor: z.string().optional(),
      limit: z.coerce.number().int().min(1).max(200).optional()
    })
  },
  responses: {
    200: {
      description: "Paginated portfolio import staged rows",
      ...json(PortfolioImportRowPageSchema)
    },
    404: { description: "Batch not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "patch",
  path: "/v1/portfolio-imports/{batchId}/rows/{rowId}",
  operationId: "updatePortfolioImportRow",
  security: secured,
  request: {
    params: rowIdParams,
    body: json(UpdatePortfolioImportRowSchema)
  },
  responses: {
    200: {
      description: "Updated portfolio import staged row",
      ...json(PortfolioImportRowSchema)
    },
    404: { description: "Row not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/portfolio-imports/{batchId}/commit",
  operationId: "commitPortfolioImportBatch",
  security: secured,
  request: {
    params: batchIdParams,
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Committed portfolio import batch into assets and position events",
      ...json(PortfolioImportBatchCommitResultSchema)
    },
    404: { description: "Batch not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/portfolio-imports/{batchId}/revert",
  operationId: "revertPortfolioImportBatch",
  security: secured,
  request: {
    params: batchIdParams,
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Reverted portfolio import batch via compensating reversals",
      ...json(PortfolioImportBatchSchema)
    },
    404: { description: "Batch not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

const emiIdParams = z.object({ emiId: EmiPlanIdSchema });
const emiInstallmentParams = z.object({
  emiId: EmiPlanIdSchema,
  installmentId: EmiInstallmentIdSchema
});

const EmiPlanComponent = EmiPlanSchema.meta({ id: "EmiPlan" });
const EmiPlanPageComponent = EmiPlanPageSchema.meta({ id: "EmiPlanPage" });
const EmiPlanDetailComponent = EmiPlanDetailSchema.meta({ id: "EmiPlanDetail" });
const EmiSummaryComponent = EmiSummarySchema.meta({ id: "EmiSummary" });
const EmiOverviewComponent = EmiOverviewSchema.meta({ id: "EmiOverview" });
const EmiInstallmentMutationResultComponent = EmiInstallmentMutationResultSchema.meta({
  id: "EmiInstallmentMutationResult"
});

registry.registerPath({
  method: "get",
  path: "/v1/emis",
  operationId: "listEmiPlans",
  security: secured,
  request: { query: ListEmiPlansQuerySchema },
  responses: {
    200: { description: "Cursor-paginated list of EMI plans", ...json(EmiPlanPageComponent) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/emis",
  operationId: "createEmiPlan",
  security: secured,
  request: { body: json(CreateEmiPlanSchema), headers: idempotencyKeyHeaders },
  responses: {
    200: {
      description: "Idempotent replay of EMI plan creation",
      headers: replayedHeaders,
      ...json(EmiPlanComponent)
    },
    201: {
      description: "Created EMI plan",
      ...json(EmiPlanComponent)
    },
    404: { description: "Account or linked transaction not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/emis/overview",
  operationId: "getEmiOverview",
  security: secured,
  responses: {
    200: {
      description:
        "Complete EMI workspace overview with summary metrics, 12-month runoff schedule, per-card breakdown, and all plans",
      ...json(EmiOverviewComponent)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/emis/summary",
  operationId: "getEmiSummary",
  security: secured,
  responses: {
    200: {
      description:
        "Aggregate EMI summary and per-card breakdown (remaining principal kept within card liability)",
      ...json(EmiSummaryComponent)
    },
    ...problemResponses
  }
});

registry.registerPath({
  method: "get",
  path: "/v1/emis/{emiId}",
  operationId: "getEmiPlan",
  security: secured,
  request: { params: emiIdParams },
  responses: {
    200: {
      description:
        "EMI plan detail with linked transactions, installment history, and next expected installment",
      ...json(EmiPlanDetailComponent)
    },
    404: { description: "EMI plan not found", ...json(ProblemDetails) },
    ...problemResponses
  }
});

registry.registerPath({
  method: "patch",
  path: "/v1/emis/{emiId}",
  operationId: "updateEmiPlan",
  security: secured,
  request: {
    params: emiIdParams,
    body: json(UpdateEmiPlanSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Updated EMI plan",
      headers: optionalReplayHeaders,
      ...json(EmiPlanComponent)
    },
    404: { description: "EMI plan or transaction not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "post",
  path: "/v1/emis/{emiId}/installments",
  operationId: "recordEmiInstallment",
  security: secured,
  request: {
    params: emiIdParams,
    body: json(CreateEmiInstallmentSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Idempotent replay of EMI installment creation",
      headers: replayedHeaders,
      ...json(EmiInstallmentMutationResultComponent)
    },
    201: {
      description:
        "Recorded billed EMI installment linked to principal and optional interest transactions",
      ...json(EmiInstallmentMutationResultComponent)
    },
    404: { description: "EMI plan or linked transaction not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "patch",
  path: "/v1/emis/{emiId}/installments/{installmentId}",
  operationId: "updateEmiInstallment",
  security: secured,
  request: {
    params: emiInstallmentParams,
    body: json(UpdateEmiInstallmentSchema),
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Updated EMI installment link or metadata",
      headers: optionalReplayHeaders,
      ...json(EmiInstallmentMutationResultComponent)
    },
    404: {
      description: "EMI plan, installment, or transaction not found",
      ...json(ProblemDetails)
    },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerPath({
  method: "delete",
  path: "/v1/emis/{emiId}/installments/{installmentId}",
  operationId: "deleteEmiInstallment",
  security: secured,
  request: {
    params: emiInstallmentParams,
    headers: idempotencyKeyHeaders
  },
  responses: {
    200: {
      description: "Removed EMI installment link (ledger transactions remain untouched)",
      headers: optionalReplayHeaders,
      ...json(EmiPlanComponent)
    },
    404: { description: "EMI plan or installment not found", ...json(ProblemDetails) },
    ...idempotencyConflictResponse,
    ...problemResponses
  }
});

registry.registerComponent("securitySchemes", "cookieAuth", {
  type: "apiKey",
  in: "cookie",
  name: "better-auth.session_token"
});
registry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer"
});

export { registry };
