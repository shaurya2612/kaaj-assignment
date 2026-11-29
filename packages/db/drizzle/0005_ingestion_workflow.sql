ALTER TABLE "extraction_runs" ADD COLUMN "read_back" jsonb;--> statement-breakpoint
CREATE UNIQUE INDEX "policy_versions_one_per_extraction_run" ON "policy_versions" USING btree ("extraction_run_id");