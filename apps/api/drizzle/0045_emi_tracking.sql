CREATE TYPE "public"."emi_plan_status" AS ENUM('active', 'completed', 'cancelled');--> statement-breakpoint
CREATE TABLE "emi_installments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"emi_plan_id" uuid NOT NULL,
	"installment_number" integer NOT NULL,
	"billed_at" timestamp with time zone NOT NULL,
	"principal_minor" bigint NOT NULL,
	"interest_minor" bigint DEFAULT 0 NOT NULL,
	"principal_transaction_id" uuid,
	"interest_transaction_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "emi_installments_number_range" CHECK ("emi_installments"."installment_number" between 1 and 120),
	CONSTRAINT "emi_installments_principal_safe_integer" CHECK ("emi_installments"."principal_minor" between 0 and 9007199254740991),
	CONSTRAINT "emi_installments_interest_safe_integer" CHECK ("emi_installments"."interest_minor" between 0 and 9007199254740991),
	CONSTRAINT "emi_installments_total_positive" CHECK (("emi_installments"."principal_minor" + "emi_installments"."interest_minor") >= 1),
	CONSTRAINT "emi_installments_distinct_transactions" CHECK ("emi_installments"."principal_transaction_id" IS NULL OR "emi_installments"."interest_transaction_id" IS NULL OR "emi_installments"."principal_transaction_id" <> "emi_installments"."interest_transaction_id")
);
--> statement-breakpoint
CREATE TABLE "emi_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"account_id" uuid NOT NULL,
	"name" text NOT NULL,
	"merchant_name" text,
	"original_principal_minor" bigint NOT NULL,
	"total_installments" integer NOT NULL,
	"interest_rate_bps" integer,
	"expected_monthly_principal_minor" bigint,
	"expected_monthly_interest_minor" bigint,
	"start_date" timestamp with time zone NOT NULL,
	"first_installment_date" timestamp with time zone,
	"billing_day" integer,
	"status" "emi_plan_status" DEFAULT 'active' NOT NULL,
	"purchase_transaction_id" uuid,
	"conversion_credit_transaction_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "emi_plans_original_principal_safe_integer" CHECK ("emi_plans"."original_principal_minor" between 1 and 9007199254740991),
	CONSTRAINT "emi_plans_total_installments_range" CHECK ("emi_plans"."total_installments" between 1 and 120),
	CONSTRAINT "emi_plans_interest_rate_bps_range" CHECK ("emi_plans"."interest_rate_bps" IS NULL OR ("emi_plans"."interest_rate_bps" between 0 and 100000)),
	CONSTRAINT "emi_plans_expected_monthly_principal_range" CHECK ("emi_plans"."expected_monthly_principal_minor" IS NULL OR ("emi_plans"."expected_monthly_principal_minor" between 1 and 9007199254740991)),
	CONSTRAINT "emi_plans_expected_monthly_interest_range" CHECK ("emi_plans"."expected_monthly_interest_minor" IS NULL OR ("emi_plans"."expected_monthly_interest_minor" between 0 and 9007199254740991)),
	CONSTRAINT "emi_plans_billing_day_range" CHECK ("emi_plans"."billing_day" IS NULL OR ("emi_plans"."billing_day" between 1 and 31)),
	CONSTRAINT "emi_plans_distinct_origin_transactions" CHECK ("emi_plans"."purchase_transaction_id" IS NULL OR "emi_plans"."conversion_credit_transaction_id" IS NULL OR "emi_plans"."purchase_transaction_id" <> "emi_plans"."conversion_credit_transaction_id")
);
--> statement-breakpoint
ALTER TABLE "emi_installments" ADD CONSTRAINT "emi_installments_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emi_installments" ADD CONSTRAINT "emi_installments_emi_plan_id_emi_plans_id_fk" FOREIGN KEY ("emi_plan_id") REFERENCES "public"."emi_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emi_installments" ADD CONSTRAINT "emi_installments_principal_transaction_id_transactions_id_fk" FOREIGN KEY ("principal_transaction_id") REFERENCES "public"."transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emi_installments" ADD CONSTRAINT "emi_installments_interest_transaction_id_transactions_id_fk" FOREIGN KEY ("interest_transaction_id") REFERENCES "public"."transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emi_plans" ADD CONSTRAINT "emi_plans_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emi_plans" ADD CONSTRAINT "emi_plans_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emi_plans" ADD CONSTRAINT "emi_plans_purchase_transaction_id_transactions_id_fk" FOREIGN KEY ("purchase_transaction_id") REFERENCES "public"."transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emi_plans" ADD CONSTRAINT "emi_plans_conversion_credit_transaction_id_transactions_id_fk" FOREIGN KEY ("conversion_credit_transaction_id") REFERENCES "public"."transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "emi_installments_plan_number_unique" ON "emi_installments" USING btree ("emi_plan_id","installment_number");--> statement-breakpoint
CREATE INDEX "emi_installments_user_plan_number" ON "emi_installments" USING btree ("user_id","emi_plan_id","installment_number");--> statement-breakpoint
CREATE UNIQUE INDEX "emi_installments_principal_txn_unique" ON "emi_installments" USING btree ("principal_transaction_id") WHERE "emi_installments"."principal_transaction_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "emi_installments_interest_txn_unique" ON "emi_installments" USING btree ("interest_transaction_id") WHERE "emi_installments"."interest_transaction_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "emi_plans_user_created_cursor" ON "emi_plans" USING btree ("user_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "emi_plans_user_account_status" ON "emi_plans" USING btree ("user_id","account_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "emi_plans_purchase_txn_unique" ON "emi_plans" USING btree ("purchase_transaction_id") WHERE "emi_plans"."purchase_transaction_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "emi_plans_conversion_credit_txn_unique" ON "emi_plans" USING btree ("conversion_credit_transaction_id") WHERE "emi_plans"."conversion_credit_transaction_id" IS NOT NULL;