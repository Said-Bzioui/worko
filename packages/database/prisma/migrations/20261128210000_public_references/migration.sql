-- Additive public references. UUID primary keys and all existing relations remain unchanged.
ALTER TABLE "organizations" ADD COLUMN "ref" VARCHAR(40);
ALTER TABLE "workspaces" ADD COLUMN "ref" VARCHAR(40);
ALTER TABLE "teams" ADD COLUMN "ref" VARCHAR(40);
ALTER TABLE "projects" ADD COLUMN "ref" VARCHAR(40);
ALTER TABLE "project_components" ADD COLUMN "ref" VARCHAR(40);
ALTER TABLE "project_versions" ADD COLUMN "ref" VARCHAR(40);

UPDATE "organizations" SET "ref" = 'org_' || replace(gen_random_uuid()::text, '-', '') WHERE "ref" IS NULL;
UPDATE "workspaces" SET "ref" = 'ws_' || replace(gen_random_uuid()::text, '-', '') WHERE "ref" IS NULL;
UPDATE "teams" SET "ref" = 'team_' || replace(gen_random_uuid()::text, '-', '') WHERE "ref" IS NULL;
UPDATE "projects" SET "ref" = 'prj_' || replace(gen_random_uuid()::text, '-', '') WHERE "ref" IS NULL;
UPDATE "project_components" SET "ref" = 'cmp_' || replace(gen_random_uuid()::text, '-', '') WHERE "ref" IS NULL;
UPDATE "project_versions" SET "ref" = 'ver_' || replace(gen_random_uuid()::text, '-', '') WHERE "ref" IS NULL;

ALTER TABLE "organizations" ALTER COLUMN "ref" SET NOT NULL;
ALTER TABLE "workspaces" ALTER COLUMN "ref" SET NOT NULL;
ALTER TABLE "teams" ALTER COLUMN "ref" SET NOT NULL;
ALTER TABLE "projects" ALTER COLUMN "ref" SET NOT NULL;
ALTER TABLE "project_components" ALTER COLUMN "ref" SET NOT NULL;
ALTER TABLE "project_versions" ALTER COLUMN "ref" SET NOT NULL;

CREATE UNIQUE INDEX "organizations_ref_key" ON "organizations"("ref");
CREATE UNIQUE INDEX "workspaces_ref_key" ON "workspaces"("ref");
CREATE UNIQUE INDEX "teams_ref_key" ON "teams"("ref");
CREATE UNIQUE INDEX "projects_ref_key" ON "projects"("ref");
CREATE UNIQUE INDEX "project_components_ref_key" ON "project_components"("ref");
CREATE UNIQUE INDEX "project_versions_ref_key" ON "project_versions"("ref");

ALTER TABLE "organizations" ADD CONSTRAINT "organizations_ref_format_check" CHECK ("ref" ~ '^org_[0-9a-f]{32}$');
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_ref_format_check" CHECK ("ref" ~ '^ws_[0-9a-f]{32}$');
ALTER TABLE "teams" ADD CONSTRAINT "teams_ref_format_check" CHECK ("ref" ~ '^team_[0-9a-f]{32}$');
ALTER TABLE "projects" ADD CONSTRAINT "projects_ref_format_check" CHECK ("ref" ~ '^prj_[0-9a-f]{32}$');
ALTER TABLE "project_components" ADD CONSTRAINT "project_components_ref_format_check" CHECK ("ref" ~ '^cmp_[0-9a-f]{32}$');
ALTER TABLE "project_versions" ADD CONSTRAINT "project_versions_ref_format_check" CHECK ("ref" ~ '^ver_[0-9a-f]{32}$');

CREATE FUNCTION prevent_public_ref_change() RETURNS trigger AS $$
BEGIN
  IF OLD."ref" IS DISTINCT FROM NEW."ref" THEN
    RAISE EXCEPTION 'Public references are immutable' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "organizations_ref_immutable" BEFORE UPDATE OF "ref" ON "organizations" FOR EACH ROW EXECUTE FUNCTION prevent_public_ref_change();
CREATE TRIGGER "workspaces_ref_immutable" BEFORE UPDATE OF "ref" ON "workspaces" FOR EACH ROW EXECUTE FUNCTION prevent_public_ref_change();
CREATE TRIGGER "teams_ref_immutable" BEFORE UPDATE OF "ref" ON "teams" FOR EACH ROW EXECUTE FUNCTION prevent_public_ref_change();
CREATE TRIGGER "projects_ref_immutable" BEFORE UPDATE OF "ref" ON "projects" FOR EACH ROW EXECUTE FUNCTION prevent_public_ref_change();
CREATE TRIGGER "project_components_ref_immutable" BEFORE UPDATE OF "ref" ON "project_components" FOR EACH ROW EXECUTE FUNCTION prevent_public_ref_change();
CREATE TRIGGER "project_versions_ref_immutable" BEFORE UPDATE OF "ref" ON "project_versions" FOR EACH ROW EXECUTE FUNCTION prevent_public_ref_change();
