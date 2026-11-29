CREATE TYPE "public"."enrichment_source" AS ENUM('credit_bureau', 'paynet', 'business_registry', 'bank_data', 'document');--> statement-breakpoint
CREATE TYPE "public"."extraction_status" AS ENUM('queued', 'extracting', 'validating', 'pending_review', 'failed');--> statement-breakpoint
CREATE TYPE "public"."field_scope" AS ENUM('profile', 'deal');--> statement-breakpoint
CREATE TYPE "public"."field_tier" AS ENUM('core', 'extended', 'derived');--> statement-breakpoint
CREATE TYPE "public"."input_type" AS ENUM('number', 'currency', 'percent', 'boolean', 'select', 'multiselect', 'date', 'text');--> statement-breakpoint
CREATE TYPE "public"."rule_operator" AS ENUM('min', 'max', 'between', 'in', 'not_in', 'is_true', 'is_false', 'lookup', 'expression', 'require_docs', 'rate_adjustment', 'manual');--> statement-breakpoint
CREATE TYPE "public"."policy_version_status" AS ENUM('draft', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "public"."review_status" AS ENUM('pending', 'approved', 'edited', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."rule_severity" AS ENUM('hard', 'soft', 'doc_requirement', 'pricing', 'manual_check');--> statement-breakpoint
CREATE TYPE "public"."unmapped_resolution" AS ENUM('new_field', 'manual_check', 'dismissed');--> statement-breakpoint
CREATE TYPE "public"."when_missing" AS ENUM('unknown', 'pass', 'fail');--> statement-breakpoint
CREATE TABLE "equipment_types" (
	"code" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"parent_code" text,
	"synonyms" text[] DEFAULT '{}'::text[] NOT NULL,
	"description" text,
	"is_vehicle" boolean DEFAULT false NOT NULL,
	"is_titled" boolean DEFAULT false NOT NULL,
	"requires_cdl" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "extraction_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"status" "extraction_status" DEFAULT 'queued' NOT NULL,
	"model" text,
	"prompt_version" text,
	"hatchet_run_id" text,
	"raw_output" jsonb,
	"error" text,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "field_definitions" (
	"key" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"question" text NOT NULL,
	"help_text" text,
	"input_type" "input_type" NOT NULL,
	"unit" text,
	"options_source" text,
	"options" jsonb,
	"validation" jsonb,
	"tier" "field_tier" NOT NULL,
	"scope" "field_scope",
	"enrichable_from" "enrichment_source"[] DEFAULT '{}' NOT NULL,
	"derived_from" jsonb,
	"ask_when" jsonb,
	"created_from_document_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "field_definitions_scope" CHECK (("field_definitions"."tier" = 'derived') = ("field_definitions"."scope" IS NULL)),
	CONSTRAINT "field_definitions_derived_from" CHECK (("field_definitions"."tier" = 'derived') = ("field_definitions"."derived_from" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "industries" (
	"code" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"parent_code" text,
	"synonyms" text[] DEFAULT '{}'::text[] NOT NULL,
	"description" text
);
--> statement-breakpoint
CREATE TABLE "lenders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"website" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lenders_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "policy_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lender_id" uuid,
	"filename" text NOT NULL,
	"sha256" text NOT NULL,
	"storage_path" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"page_count" integer,
	"pages" jsonb,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "policy_documents_sha256_unique" UNIQUE("sha256")
);
--> statement-breakpoint
CREATE TABLE "policy_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lender_id" uuid NOT NULL,
	"version_no" integer NOT NULL,
	"status" "policy_version_status" DEFAULT 'draft' NOT NULL,
	"source_document_id" uuid,
	"extraction_run_id" uuid,
	"change_note" text,
	"field_impact" jsonb,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "policy_versions_lenderId_versionNo_unique" UNIQUE("lender_id","version_no"),
	CONSTRAINT "policy_versions_published_at" CHECK (("policy_versions"."status" = 'draft') = ("policy_versions"."published_at" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "programs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"policy_version_id" uuid NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"rank" integer NOT NULL,
	"applies_when" jsonb,
	"description" text,
	"rate_note" text,
	"source_page" integer,
	"source_quote" text,
	CONSTRAINT "programs_policyVersionId_key_unique" UNIQUE("policy_version_id","key"),
	CONSTRAINT "programs_id_policyVersionId_unique" UNIQUE("id","policy_version_id"),
	CONSTRAINT "programs_rank_positive" CHECK ("programs"."rank" >= 1)
);
--> statement-breakpoint
CREATE TABLE "rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"policy_version_id" uuid NOT NULL,
	"program_id" uuid,
	"position" integer NOT NULL,
	"field" text,
	"operator" "rule_operator" NOT NULL,
	"value" jsonb,
	"applies_when" jsonb,
	"when_missing" "when_missing" DEFAULT 'unknown' NOT NULL,
	"severity" "rule_severity" NOT NULL,
	"message" text,
	"source_page" integer,
	"source_quote" text,
	"review_status" "review_status" DEFAULT 'pending' NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rules_operator_severity" CHECK (("rules"."operator" = 'require_docs') = ("rules"."severity" = 'doc_requirement')
      AND ("rules"."operator" = 'rate_adjustment') = ("rules"."severity" = 'pricing')
      AND ("rules"."operator" = 'manual') = ("rules"."severity" = 'manual_check')),
	CONSTRAINT "rules_field_presence" CHECK (CASE
        WHEN "rules"."operator" IN ('expression', 'require_docs', 'rate_adjustment') THEN "rules"."field" IS NULL
        WHEN "rules"."operator" = 'manual' THEN TRUE
        ELSE "rules"."field" IS NOT NULL
      END)
);
--> statement-breakpoint
CREATE TABLE "unmapped_clauses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"policy_version_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"source_page" integer NOT NULL,
	"source_quote" text NOT NULL,
	"reason" text NOT NULL,
	"resolution" "unmapped_resolution",
	"resolved_rule_id" uuid,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "unmapped_resolved_at" CHECK (("unmapped_clauses"."resolution" IS NULL) = ("unmapped_clauses"."resolved_at" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "equipment_types" ADD CONSTRAINT "equipment_types_parent_code_equipment_types_code_fk" FOREIGN KEY ("parent_code") REFERENCES "public"."equipment_types"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extraction_runs" ADD CONSTRAINT "extraction_runs_document_id_policy_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."policy_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_definitions" ADD CONSTRAINT "field_definitions_created_from_document_id_policy_documents_id_fk" FOREIGN KEY ("created_from_document_id") REFERENCES "public"."policy_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "industries" ADD CONSTRAINT "industries_parent_code_industries_code_fk" FOREIGN KEY ("parent_code") REFERENCES "public"."industries"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_documents" ADD CONSTRAINT "policy_documents_lender_id_lenders_id_fk" FOREIGN KEY ("lender_id") REFERENCES "public"."lenders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_versions" ADD CONSTRAINT "policy_versions_lender_id_lenders_id_fk" FOREIGN KEY ("lender_id") REFERENCES "public"."lenders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_versions" ADD CONSTRAINT "policy_versions_source_document_id_policy_documents_id_fk" FOREIGN KEY ("source_document_id") REFERENCES "public"."policy_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_versions" ADD CONSTRAINT "policy_versions_extraction_run_id_extraction_runs_id_fk" FOREIGN KEY ("extraction_run_id") REFERENCES "public"."extraction_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_policy_version_id_policy_versions_id_fk" FOREIGN KEY ("policy_version_id") REFERENCES "public"."policy_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rules" ADD CONSTRAINT "rules_policy_version_id_policy_versions_id_fk" FOREIGN KEY ("policy_version_id") REFERENCES "public"."policy_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rules" ADD CONSTRAINT "rules_field_field_definitions_key_fk" FOREIGN KEY ("field") REFERENCES "public"."field_definitions"("key") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "rules" ADD CONSTRAINT "rules_program_id_policy_version_id_programs_id_policy_version_id_fk" FOREIGN KEY ("program_id","policy_version_id") REFERENCES "public"."programs"("id","policy_version_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unmapped_clauses" ADD CONSTRAINT "unmapped_clauses_policy_version_id_policy_versions_id_fk" FOREIGN KEY ("policy_version_id") REFERENCES "public"."policy_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unmapped_clauses" ADD CONSTRAINT "unmapped_clauses_resolved_rule_id_rules_id_fk" FOREIGN KEY ("resolved_rule_id") REFERENCES "public"."rules"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "extraction_runs_document_id_index" ON "extraction_runs" USING btree ("document_id");--> statement-breakpoint
CREATE UNIQUE INDEX "policy_versions_one_published_per_lender" ON "policy_versions" USING btree ("lender_id") WHERE "policy_versions"."status" = 'published';--> statement-breakpoint
CREATE INDEX "programs_policy_version_id_index" ON "programs" USING btree ("policy_version_id");--> statement-breakpoint
CREATE INDEX "rules_policy_version_id_index" ON "rules" USING btree ("policy_version_id");--> statement-breakpoint
CREATE INDEX "unmapped_clauses_policy_version_id_index" ON "unmapped_clauses" USING btree ("policy_version_id");