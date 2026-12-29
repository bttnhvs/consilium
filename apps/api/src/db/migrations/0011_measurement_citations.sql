ALTER TABLE "message_citations" ALTER COLUMN "document_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "message_citations" ALTER COLUMN "page_no" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "message_citations" ALTER COLUMN "quote" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "message_citations" ADD COLUMN "measurement_kind" text;--> statement-breakpoint
ALTER TABLE "message_citations" ADD COLUMN "period_from" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "message_citations" ADD COLUMN "period_to" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "message_citations" ADD CONSTRAINT "message_citations_source_check" CHECK (("message_citations"."document_id" is not null and "message_citations"."page_no" is not null and "message_citations"."quote" is not null and "message_citations"."measurement_kind" is null)
        or ("message_citations"."document_id" is null and "message_citations"."quote" is null and "message_citations"."measurement_kind" is not null and "message_citations"."period_from" is not null and "message_citations"."period_to" is not null));