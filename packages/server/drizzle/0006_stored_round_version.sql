-- A stored round keeps the version it was dealt on, every setting's value and its stage (ADR 0079, ADR 0143).
-- A round stored before this kept none of them: its settings are written as an empty object, which says so.
ALTER TABLE "puzzle_round" ADD COLUMN "version" text;--> statement-breakpoint
ALTER TABLE "puzzle_round" ADD COLUMN "settings" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "puzzle_round" ALTER COLUMN "settings" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "puzzle_round" ADD COLUMN "stage" text;
