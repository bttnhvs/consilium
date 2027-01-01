CREATE TABLE "rehab_exercises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"name" text NOT NULL,
	"amount" text NOT NULL,
	"times_per_day" integer NOT NULL,
	"instructions" text,
	"ended_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rehab_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"day" date NOT NULL,
	"times" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rehab_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"started_on" date NOT NULL,
	"ended_on" date,
	"note" text,
	"source_document_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rehab_exercises" ADD CONSTRAINT "rehab_exercises_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehab_exercises" ADD CONSTRAINT "rehab_exercises_plan_id_rehab_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."rehab_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehab_log" ADD CONSTRAINT "rehab_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehab_log" ADD CONSTRAINT "rehab_log_exercise_id_rehab_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."rehab_exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehab_plans" ADD CONSTRAINT "rehab_plans_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehab_plans" ADD CONSTRAINT "rehab_plans_source_document_id_documents_id_fk" FOREIGN KEY ("source_document_id") REFERENCES "public"."documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rehab_exercises_user_idx" ON "rehab_exercises" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "rehab_exercises_plan_idx" ON "rehab_exercises" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "rehab_log_user_idx" ON "rehab_log" USING btree ("user_id","day");--> statement-breakpoint
CREATE UNIQUE INDEX "rehab_log_exercise_day_key" ON "rehab_log" USING btree ("exercise_id","day");--> statement-breakpoint
CREATE INDEX "rehab_plans_user_idx" ON "rehab_plans" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "rehab_plans_one_running_key" ON "rehab_plans" USING btree ("user_id") WHERE "rehab_plans"."ended_on" is null;