CREATE TYPE "public"."application_status" AS ENUM('draft', 'submitted', 'withdrawn');--> statement-breakpoint
CREATE TYPE "public"."field_value_owner" AS ENUM('business', 'application');--> statement-breakpoint
CREATE TYPE "public"."field_value_source" AS ENUM('applicant', 'follow_up');--> statement-breakpoint
CREATE TYPE "public"."match_result_status" AS ENUM('eligible', 'needs_info', 'ineligible', 'error');--> statement-breakpoint
CREATE TYPE "public"."underwriting_run_kind" AS ENUM('submit', 'follow_up', 'recheck');--> statement-breakpoint
CREATE TYPE "public"."underwriting_run_status" AS ENUM('queued', 'validating', 'evaluating', 'completed', 'failed', 'cancelled');--> statement-breakpoint
CREATE TABLE "businesses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loan_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid NOT NULL,
	"status" "application_status" DEFAULT 'draft' NOT NULL,
	"submitted_at" timestamp with time zone,
	"withdrawn_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "loan_applications_submitted_at" CHECK (("loan_applications"."status" <> 'submitted') OR ("loan_applications"."submitted_at" IS NOT NULL)),
	CONSTRAINT "loan_applications_withdrawn_at" CHECK (("loan_applications"."status" = 'withdrawn') = ("loan_applications"."withdrawn_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "field_values" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_type" "field_value_owner" NOT NULL,
	"owner_id" uuid NOT NULL,
	"field_key" text NOT NULL,
	"value" jsonb NOT NULL,
	"source" "field_value_source" DEFAULT 'applicant' NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "field_values_owner_field_unique" UNIQUE("owner_type","owner_id","field_key")
);
--> statement-breakpoint
CREATE TABLE "underwriting_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"kind" "underwriting_run_kind" DEFAULT 'submit' NOT NULL,
	"scoped_lender_ids" uuid[],
	"status" "underwriting_run_status" DEFAULT 'queued' NOT NULL,
	"total_lenders" integer DEFAULT 0 NOT NULL,
	"completed_lenders" integer DEFAULT 0 NOT NULL,
	"as_of" timestamp with time zone DEFAULT now() NOT NULL,
	"features" jsonb,
	"hatchet_run_id" text,
	"error" text,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "match_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"lender_id" uuid NOT NULL,
	"policy_version_id" uuid NOT NULL,
	"status" "match_result_status" NOT NULL,
	"eligible" boolean DEFAULT false NOT NULL,
	"summary" text NOT NULL,
	"best_program_key" text,
	"best_confirmed" jsonb,
	"pending_program_key" text,
	"pending_better" jsonb,
	"fit_score" integer DEFAULT 0 NOT NULL,
	"provisional" boolean DEFAULT false NOT NULL,
	"criteria" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"missing_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"also_asks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"also_noted" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"carried_from_version_id" uuid,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "match_results_run_lender_unique" UNIQUE("run_id","lender_id"),
	CONSTRAINT "match_results_fit_score" CHECK ("match_results"."fit_score" BETWEEN 0 AND 100),
	CONSTRAINT "match_results_eligible_status" CHECK ("match_results"."eligible" = ("match_results"."status" = 'eligible'))
);
--> statement-breakpoint
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_values" ADD CONSTRAINT "field_values_field_key_field_definitions_key_fk" FOREIGN KEY ("field_key") REFERENCES "public"."field_definitions"("key") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "underwriting_runs" ADD CONSTRAINT "underwriting_runs_application_id_loan_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."loan_applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_run_id_underwriting_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."underwriting_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_lender_id_lenders_id_fk" FOREIGN KEY ("lender_id") REFERENCES "public"."lenders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_policy_version_id_policy_versions_id_fk" FOREIGN KEY ("policy_version_id") REFERENCES "public"."policy_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_carried_from_version_id_policy_versions_id_fk" FOREIGN KEY ("carried_from_version_id") REFERENCES "public"."policy_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "loan_applications_business_id_idx" ON "loan_applications" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "field_values_owner_idx" ON "field_values" USING btree ("owner_type","owner_id");--> statement-breakpoint
CREATE INDEX "underwriting_runs_app_created_idx" ON "underwriting_runs" USING btree ("application_id","created_at");--> statement-breakpoint
CREATE INDEX "match_results_run_id_idx" ON "match_results" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "match_results_lender_version_idx" ON "match_results" USING btree ("lender_id","policy_version_id");