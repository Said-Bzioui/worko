# Public References and API Migration Plan

## Status

Audit complete; implementation follows this plan. This document is created before application code or database schema is changed.

## Audit findings

- PostgreSQL uses UUID primary keys internally. Organization, Workspace, Team, Project, ProjectComponent, and ProjectVersion have no public reference column today.
- The schema already has tenant relationships needed for scoped resolution: Workspace → Organization, Project → Workspace, Team → Workspace, and Component/Version → Project. Project also has composite workspace constraints for team/workflow ownership.
- Nest uses URI versioning with `/api/v1`. Organization, Workspace, and Project controllers expose internal IDs in route parameters. Project member, component, version, team assignment, archive, and restore routes inherit this pattern. User IDs in member-management routes are a separate identity concern and are outside this resource-reference change.
- Services and guards accept internal UUIDs and enforce membership/permissions. Reference resolution must feed these same canonical IDs into existing services and guards, rather than duplicate domain behavior.
- Team has a Prisma model but no backend Team controller/service. The DB-05.1 work will add only the API surface needed for the specified workspace-scoped team references and use the existing relation model; no Issue Management endpoints are included.
- Issues already have the project issue-key convention. DB-05.1 will not change Issue schema or implement Issue Management.
- `pnpm worko:routes` is a source scanner in `tools/cli/src/commands/routes.ts`; it currently assumes v1 for any versioned controller and has no exposure, nesting, or duplicate checks.

## Migration plan

1. Add nullable `ref VARCHAR(40)` columns to organizations, workspaces, teams, projects, project_components, and project_versions. Preserve all primary keys, foreign keys, and existing indexes.
2. Backfill every existing row as its entity prefix plus 32 lowercase hexadecimal characters generated from PostgreSQL `gen_random_uuid()` (for example `org_` + UUID without hyphens). This has the same public format and 122 bits of randomness as the application generator.
3. Add format checks and unique indexes after backfill, then set each column `NOT NULL`. No database default will be used; application code remains the sole source for references on new rows.
4. Deploy the additive migration with `prisma migrate deploy`; never reset, drop, or rewrite existing migrations. Verify row counts, null counts, format, and uniqueness before and after deployment.

## API compatibility plan

- Per product direction, keep the API version at `/api/v1`; no v2 routes are introduced.
- Refactor the existing resource routes to use refs and the specified parent hierarchy: `/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/...`. Team routes are workspace-scoped. Component and version routes include their full project parent chain.
- This is a URL contract change for existing clients. Coordinate client updates with this backend release and document the changed paths. Do not accept internal UUIDs as aliases on the public routes, since that would continue exposing them as public identifiers.
- List/detail responses expose `ref` as the public identifier. Keep database IDs available internally for relations and existing service operations; public response serialization must be reviewed against existing DTO conventions during implementation.

## Reference and authorization design

- Central registry: `org_`, `ws_`, `prj_`, `team_`, `cmp_`, `ver_`; reserve `brd_` and `spr_` for future additions. Issues continue using issue keys such as `WORKO-104`.
- Application generator uses Node cryptographic randomness and a single lowercase hexadecimal suffix format. Create operations ignore/reject any client-supplied `ref`; references are immutable.
- The database unique constraint is the final collision detector. A collision fails the create safely and cannot overwrite another resource; the application never resolves/reuses a conflicting ref. Probability is negligible at 128 random bits (UUIDv4 contributes 122 random bits).
- A shared resolver validates syntax and queries within supplied parent context. Nested project resolution verifies project → workspace → organization in one scoped query path. Invalid and unknown refs return the same NotFound response.
- Existing Better Auth session validation, membership guards, PermissionGuard, RBAC checks, and service-level ownership checks remain required. Refs are identifiers, not capabilities.

## Route Explorer and verification

- Update `pnpm worko:routes` to report explicit controller/method versions and validate duplicate method+path pairs, internal resource ID parameters on public patterns, and missing organization/workspace/project parents on nested v2 routes.
- Add migration/generator/resolver and endpoint integration coverage for formats, uniqueness/collision behavior, immutability, backfill, invalid refs, parent mismatch, tenant isolation/IDOR, response refs, route compatibility, and route-pattern checks.
- Run schema generation, the relevant backend tests, Route Explorer, build, and lint. Report any environment-dependent migration check separately; do not point a migration at a production database from this change.

## Rollout

1. Review and apply additive migration in a non-production database.
2. Deploy backend and client changes together for the ref-based v1 route contract.
3. Keep the URI version at v1; no v2 route family is part of DB-05.1.
