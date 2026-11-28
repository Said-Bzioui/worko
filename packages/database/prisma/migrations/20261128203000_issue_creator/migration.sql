ALTER TABLE "issues" ADD COLUMN "createdById" TEXT;

UPDATE "issues"
SET "createdById" = "reporterId"
WHERE "createdById" IS NULL;

ALTER TABLE "issues" ALTER COLUMN "createdById" SET NOT NULL;

CREATE INDEX "issues_createdById_idx" ON "issues"("createdById");

ALTER TABLE "issues"
  ADD CONSTRAINT "issues_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "user"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
