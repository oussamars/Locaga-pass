ALTER TABLE "service_requests" ADD COLUMN "margin_bps" integer;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "margin_bps" integer;--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_margin_range" CHECK ("service_requests"."margin_bps" IS NULL OR "service_requests"."margin_bps" BETWEEN 0 AND 10000);--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_margin_range" CHECK ("services"."margin_bps" IS NULL OR "services"."margin_bps" BETWEEN 0 AND 10000);