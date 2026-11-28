ALTER TYPE "IssueLinkType" ADD VALUE IF NOT EXISTS 'CLONES';

ALTER TABLE "custom_fields" ADD COLUMN "archivedAt" TIMESTAMP(3);

CREATE INDEX "custom_fields_workspaceId_archivedAt_idx"
  ON "custom_fields"("workspaceId", "archivedAt");
