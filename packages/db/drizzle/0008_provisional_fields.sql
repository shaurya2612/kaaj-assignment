CREATE TYPE "public"."field_status" AS ENUM('active', 'provisional');--> statement-breakpoint
ALTER TABLE "field_definitions" ADD COLUMN "status" "field_status" DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "field_definitions" ADD COLUMN "introduced_in_version_id" uuid;--> statement-breakpoint
ALTER TABLE "field_definitions" ADD CONSTRAINT "field_definitions_introduced_in_version_id_policy_versions_id_fk" FOREIGN KEY ("introduced_in_version_id") REFERENCES "public"."policy_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_definitions" ADD CONSTRAINT "field_definitions_provisional" CHECK (("field_definitions"."status" = 'provisional') = ("field_definitions"."introduced_in_version_id" IS NOT NULL));