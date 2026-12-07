ALTER TABLE "service_requests" ADD COLUMN "discount_bps" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "service_requests" ADD COLUMN "estimated_list_amount_minor" integer;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "discount_bps" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_discount_range" CHECK ("service_requests"."discount_bps" BETWEEN 0 AND 5000);--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_list_amount_nonneg" CHECK ("service_requests"."estimated_list_amount_minor" IS NULL OR "service_requests"."estimated_list_amount_minor" >= 0);--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_discount_range" CHECK ("services"."discount_bps" BETWEEN 0 AND 5000);