CREATE TYPE "public"."local_place_category" AS ENUM('restaurant', 'beach', 'pharmacy', 'supermarket');--> statement-breakpoint
CREATE TABLE "local_places" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"category" "local_place_category" NOT NULL,
	"name" text NOT NULL,
	"description" jsonb NOT NULL,
	"area" text,
	"map_url" text NOT NULL,
	"image" text,
	"status" "publish_status" DEFAULT 'draft' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "local_places" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "service_requests" ADD COLUMN "preferred_time" text;--> statement-breakpoint
ALTER TABLE "service_requests" ADD COLUMN "transfer_direction" text;--> statement-breakpoint
ALTER TABLE "service_requests" ADD COLUMN "flight_number" text;--> statement-breakpoint
ALTER TABLE "service_requests" ADD COLUMN "flight_time" text;--> statement-breakpoint
ALTER TABLE "local_places" ADD CONSTRAINT "local_places_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "local_places_org_status_idx" ON "local_places" USING btree ("organization_id","status","category");--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_preferred_time" CHECK ("service_requests"."preferred_time" IS NULL OR "service_requests"."preferred_time" IN ('morning', 'afternoon', 'evening'));--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_transfer_direction" CHECK ("service_requests"."transfer_direction" IS NULL OR "service_requests"."transfer_direction" IN ('arrival', 'departure'));--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_flight_time" CHECK ("service_requests"."flight_time" IS NULL OR "service_requests"."flight_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');