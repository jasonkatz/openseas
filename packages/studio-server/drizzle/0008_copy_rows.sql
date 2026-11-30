DROP INDEX "studio"."draft_owner_puzzle";--> statement-breakpoint
ALTER TABLE "studio"."draft" ADD COLUMN "kind" text DEFAULT 'draft' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "draft_owner_puzzle" ON "studio"."draft" USING btree ("owner","puzzle","kind");