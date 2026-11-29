CREATE TYPE "public"."clause_category" AS ENUM('unmapped', 'not_a_requirement');--> statement-breakpoint
CREATE TYPE "public"."clause_kind" AS ENUM('field', 'code', 'broker_terms', 'boilerplate', 'lender_process', 'other');--> statement-breakpoint
CREATE TYPE "public"."taxonomy_kind" AS ENUM('industry', 'equipment');--> statement-breakpoint
CREATE TYPE "public"."term_source" AS ENUM('label', 'lender_pdf', 'generated', 'reviewer');--> statement-breakpoint
CREATE TABLE "taxonomy_terms" (
	"kind" "taxonomy_kind" NOT NULL,
	"term_normalized" text NOT NULL,
	"term" text NOT NULL,
	"industry_code" text,
	"equipment_code" text,
	"source" "term_source" NOT NULL,
	"document_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "taxonomy_terms_kind_term_normalized_pk" PRIMARY KEY("kind","term_normalized"),
	CONSTRAINT "taxonomy_terms_one_code" CHECK (("taxonomy_terms"."kind" = 'industry' AND "taxonomy_terms"."industry_code" IS NOT NULL AND "taxonomy_terms"."equipment_code" IS NULL)
       OR ("taxonomy_terms"."kind" = 'equipment' AND "taxonomy_terms"."equipment_code" IS NOT NULL AND "taxonomy_terms"."industry_code" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "equipment_types" ADD COLUMN "created_from_document_id" uuid;--> statement-breakpoint
ALTER TABLE "equipment_types" ADD COLUMN "created_note" text;--> statement-breakpoint
ALTER TABLE "equipment_types" ADD COLUMN "embedding" halfvec(3072);--> statement-breakpoint
ALTER TABLE "equipment_types" ADD COLUMN "embedding_model" text;--> statement-breakpoint
ALTER TABLE "equipment_types" ADD COLUMN "embedding_text_hash" text;--> statement-breakpoint
ALTER TABLE "field_definitions" ADD COLUMN "label_normalized" text;--> statement-breakpoint
ALTER TABLE "field_definitions" ADD COLUMN "embedding" halfvec(3072);--> statement-breakpoint
ALTER TABLE "field_definitions" ADD COLUMN "embedding_model" text;--> statement-breakpoint
ALTER TABLE "field_definitions" ADD COLUMN "embedding_text_hash" text;--> statement-breakpoint
ALTER TABLE "industries" ADD COLUMN "created_from_document_id" uuid;--> statement-breakpoint
ALTER TABLE "industries" ADD COLUMN "created_note" text;--> statement-breakpoint
ALTER TABLE "industries" ADD COLUMN "embedding" halfvec(3072);--> statement-breakpoint
ALTER TABLE "industries" ADD COLUMN "embedding_model" text;--> statement-breakpoint
ALTER TABLE "industries" ADD COLUMN "embedding_text_hash" text;--> statement-breakpoint
ALTER TABLE "policy_versions" ADD COLUMN "core_checklist" jsonb;--> statement-breakpoint
ALTER TABLE "rules" ADD COLUMN "confidence" integer;--> statement-breakpoint
ALTER TABLE "rules" ADD COLUMN "terms" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "unmapped_clauses" ADD COLUMN "category" "clause_category" DEFAULT 'unmapped' NOT NULL;--> statement-breakpoint
ALTER TABLE "unmapped_clauses" ADD COLUMN "kind" "clause_kind";--> statement-breakpoint
ALTER TABLE "unmapped_clauses" ADD COLUMN "term" text;--> statement-breakpoint
ALTER TABLE "unmapped_clauses" ADD COLUMN "candidates_considered" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "unmapped_clauses" ADD COLUMN "fair_lending_concern" text;--> statement-breakpoint
ALTER TABLE "taxonomy_terms" ADD CONSTRAINT "taxonomy_terms_industry_code_industries_code_fk" FOREIGN KEY ("industry_code") REFERENCES "public"."industries"("code") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "taxonomy_terms" ADD CONSTRAINT "taxonomy_terms_equipment_code_equipment_types_code_fk" FOREIGN KEY ("equipment_code") REFERENCES "public"."equipment_types"("code") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "taxonomy_terms" ADD CONSTRAINT "taxonomy_terms_document_id_policy_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."policy_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "taxonomy_terms_industry_code_index" ON "taxonomy_terms" USING btree ("industry_code");--> statement-breakpoint
CREATE INDEX "taxonomy_terms_equipment_code_index" ON "taxonomy_terms" USING btree ("equipment_code");--> statement-breakpoint
ALTER TABLE "equipment_types" ADD CONSTRAINT "equipment_types_created_from_document_id_policy_documents_id_fk" FOREIGN KEY ("created_from_document_id") REFERENCES "public"."policy_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "industries" ADD CONSTRAINT "industries_created_from_document_id_policy_documents_id_fk" FOREIGN KEY ("created_from_document_id") REFERENCES "public"."policy_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "equipment_types_embedding_hnsw" ON "equipment_types" USING hnsw ("embedding" halfvec_cosine_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "field_definitions_label_normalized" ON "field_definitions" USING btree ("label_normalized");--> statement-breakpoint
CREATE INDEX "field_definitions_embedding_hnsw" ON "field_definitions" USING hnsw ("embedding" halfvec_cosine_ops);--> statement-breakpoint
CREATE INDEX "industries_embedding_hnsw" ON "industries" USING hnsw ("embedding" halfvec_cosine_ops);--> statement-breakpoint
ALTER TABLE "rules" ADD CONSTRAINT "rules_confidence" CHECK ("rules"."confidence" BETWEEN 0 AND 100);--> statement-breakpoint
ALTER TABLE "unmapped_clauses" ADD CONSTRAINT "unmapped_kind_matches_category" CHECK ("unmapped_clauses"."kind" IS NULL OR "unmapped_clauses"."kind" = 'other'
       OR ("unmapped_clauses"."category" = 'unmapped' AND "unmapped_clauses"."kind" IN ('field', 'code'))
       OR ("unmapped_clauses"."category" = 'not_a_requirement' AND "unmapped_clauses"."kind" IN ('broker_terms', 'boilerplate', 'lender_process')));