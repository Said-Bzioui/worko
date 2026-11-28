# WORKO authentication and authorization audit

**Date:** 2026-11-28  
**Scope:** Static review of the current Better Auth integration, NestJS authorization, user endpoints, tenant-scoped services, database schema, and existing authorization integration spec.  
**Status:** Audit snapshot followed by priority fixes. The findings below describe the baseline reviewed. Remediation and verification status are recorded at the end.

## Executive summary

Keep Better Auth sessions. The organization and workspace APIs already validate sessions, active tenant membership, and permissions. The current implementation is not production-ready for the stated security goals because the user API is outside that protection: it exposes user records without authentication, allows profile changes by ID, and protects deletion with a client-controlled `x-role` header. Returned user records can include the legacy `password` field.

The project also has a last-organization-admin check, but its count ignores membership status and is vulnerable to concurrent demotions or removals. Project and issue authorization is not implemented in NestJS yet. Audit log storage exists in the schema, but no writer was found.

## Findings

| ID | Area | Status | Severity | Finding |
|---|---|---|---|---|
| F-01 | Authentication / user API | Vulnerable | Critical | `/api/v1/users` routes do not use `AuthGuard`. List and detail return full Prisma `User` records, including the `password` column where populated. Update accepts an arbitrary user ID. See `apps/backend_api/src/modules/users/users.controller.ts` and `users.service.ts`. |
| F-02 | Admin protection / user API | Vulnerable | Critical | User deletion relies on `RoleGuard`, which trusts `x-role: admin` supplied by the caller. It does not validate a Better Auth session or a server-side role. See `apps/backend_api/src/guards/role.guard.ts` and `users.controller.ts`. |
| F-03 | Last organization admin | Vulnerable | High | Demotion/removal checks count role assignments without requiring the remaining admin's membership to be active. Concurrent requests can both observe another admin and leave the organization without an active admin. See `organizations.service.ts`. |
| F-04 | Session and cookie configuration | Needs testing | High | Better Auth is used with a PostgreSQL adapter and `AuthGuard` calls `getSession()` for protected organization/workspace routes. Expiry, cookie attributes, and refresh behavior are not configured explicitly in `BetterAuthService`; effective production behavior depends on Better Auth defaults and the deployed HTTPS/base URL setup. Verify the exact installed version and emitted cookies. |
| F-05 | CSRF / trusted origins | Needs testing | High | Better Auth is mounted as an HTTP handler and has a `trustedOrigins` list, but the list contains localhost origins and `BETTER_AUTH_URL` only. A separately hosted production frontend may be missing. Nest CORS uses a separate `CORS_ORIGINS` list. Check both lists against production origins and exercise cookie-authenticated mutations from trusted and untrusted origins. |
| F-06 | Brute-force protection | Needs testing | High | Nest has a global Arcjet limit of 100 requests per 60 seconds. Better Auth routes are mounted directly on Express, so they do not pass through Nest guards such as the Arcjet `APP_GUARD`. Better Auth may apply its own route limits, but there is no explicit project configuration or verification of its storage and proxy IP handling. No per-account lockout or distributed Redis limiter is configured here. |
| F-07 | Tenant authorization | Implemented, with coverage gaps | Medium | Organization and workspace controllers use session, membership, and permission guards. Membership checks require `ACTIVE` status, and workspace membership also checks parent-organization membership. Existing integration coverage checks some cross-tenant requests. It does not establish complete coverage for every resource or every route. |
| F-08 | Project/issue ownership | Implemented for project and issue APIs; issue integration coverage pending | High before project/issue APIs | DB-05 adds project-scoped routes and RBAC. DB-06 adds session-protected issue routes, project/workspace membership validation, centralized issue permissions, and child-resource ownership checks. Runtime negative-authorization coverage for the new issue routes remains pending. |
| F-09 | Audit logs | Missing | Medium | The `AuditLog` database model exists, but no application writer or use of `prisma.auditLog` was found. Sensitive membership, role, and admin changes are therefore not recorded by the current application code. |
| F-10 | Security test coverage | Implemented, with production-flow gaps | High | DB-04 and DB-05 integration tests cover selected authorization paths, project resources, tenant isolation, and concurrent key creation. The complete backend test suite passed locally against PostgreSQL (22 tests across 7 files). Real Better Auth cookie flows and broader production scenarios still need dedicated coverage. |

## Evidence and implementation status

### Authentication and sessions

- `apps/backend_api/src/lib/better-auth/better-auth.service.ts` configures Better Auth with the Prisma adapter, `/api/v1/auth`, and email/password login.
- `apps/backend_api/src/lib/better-auth/auth.guard.ts` asks Better Auth for the current session on each guarded request and rejects requests without both a user and session.
- Organization and workspace controllers apply `AuthGuard` at controller level.
- The User model has a `Session` relation and session expiry field in `packages/database/prisma/schema/identity.prisma`.
- No explicit session lifetime, refresh/update age, cookie attributes, password length policy, or session-management policy is set in `BetterAuthService`. Treat the runtime defaults as unverified until checked against the installed Better Auth version and deployment configuration.
- `docs/backend/AUTHENTICATION.md` describes some defaults as guaranteed. The implementation does not pin those choices. Update the documentation after runtime behavior has been verified.

### Authorization and multi-tenancy

- `OrgMemberGuard` requires an active membership in the organization identified by the route.
- `WorkspaceMemberGuard` loads the workspace, requires active organization membership, then requires active workspace membership.
- `PermissionGuard` checks declared `@RequirePermissions()` keys against role assignments in the relevant tenant scope.
- Organization and workspace endpoints apply these guards to tenant-scoped operations.
- `findAllForUser` and `findAllInOrganizationForUser` filter returned records by active membership.
- This protection does not cover `UsersController`, which has no controller-level session guard.

### Role escalation and admin continuity

- Role assignment DTOs restrict organization and workspace roles to their respective known role keys.
- Assignment routes require `organization:assign_roles` or `workspace:assign_roles`.
- Organization role assignment and member removal attempt to preserve one organization admin. The queries should count only other active members and must be made safe against concurrent changes.
- `RoleGuard` is not a secure admin authorization mechanism because it accepts a raw request header.

### Resource ownership

- Organization and workspace access is tied to membership and permission checks on the route resource IDs.
- Project/issue HTTP authorization is not implemented yet. Database relationships alone do not enforce all ownership rules: notably, issue parent and issue link relations are not scoped by workspace in their foreign keys.
- Before project/issue endpoints ship, every lookup and mutation should constrain the resource by the validated tenant context, then apply any project membership or resource-specific rules.

### Rate limits and logging

- `apps/backend_api/src/app.module.ts` configures Arcjet Shield and a 100-per-minute fixed window for Nest routes.
- `apps/backend_api/src/lib/better-auth/better-auth.service.ts` has no explicit Better Auth rate-limit configuration.
- `ApiKeyMiddleware` is currently a no-op; it does not add an authentication control.
- `AuditLog` exists in `packages/database/prisma/schema/platform.prisma`; no application write path was found.

## Existing verification

`apps/backend_api/src/modules/organizations/tenancy-authz.spec.ts` is an integration spec that mocks Better Auth session lookup. It covers unauthenticated organization requests, cross-organization and cross-workspace access, selected role permissions, and sensitive fields on organization member responses. The complete backend suite passed: 22 tests across 7 files, including the DB-05 PostgreSQL project integration suite. These tests do not exercise production Better Auth cookie issuance and validation end to end.

## Recommended remediation order

1. Close or redesign the user CRUD endpoints. Require Better Auth sessions, authorize self-service operations against the authenticated user ID, restrict administrative operations to database-backed permissions, and select safe response fields that omit password/account/session data.
2. Replace the header-based `RoleGuard` and audit all routes for any use of it.
3. Make last-admin checks consider active memberships and serialize role/removal operations so concurrent requests cannot remove the final active admin.
4. Verify Better Auth production cookie, expiry, revocation, trusted-origin, and rate-limit behavior against the pinned package version and deployed proxy topology. Add explicit configuration where relying on defaults would be ambiguous.
5. Add project and issue authorization before exposing those APIs. Cover tenant mismatch for IDs, nested resources, parent issues, links, comments, files, and other related records.
6. Add an audit-log writer for security-sensitive changes, including membership and role changes, without storing secrets or credentials.
7. Add negative integration coverage for the gaps above, including real Better Auth cookie flows and cross-tenant resource IDs.

## Remediation started

- **F-01 and F-02:** Removed public user creation, global user listing, ID-based profile lookup/update, and deletion routes. Better Auth remains the sign-up path. `GET /api/v1/users/me` and `PATCH /api/v1/users/me` now require `AuthGuard`, derive the target ID from the validated session, and select only profile fields. Removed the header-based `RoleGuard`.
- **F-03:** Last-admin queries now count only other active organization members. Role assignment and removal lock the organization row inside their transaction so competing changes serialize. The organization integration cases passed in the full backend suite.
- **Verification:** `pnpm --filter worko build` and `pnpm --filter worko lint` passed. `pnpm --filter worko test` passed, 22 tests across 7 files, against the configured PostgreSQL database. The DB-05 project integration suite passed, 9 tests. The additive project archive-state migration was applied without resetting or dropping the database.
- **F-08:** Project and issue endpoints validate the session, workspace and organization membership, scoped permissions, and resource ownership. DB-06 adds `IssueAccessGuard` for issue IDs and permission-guarded operations for issues and their child resources. The new issue routes have not yet received dedicated PostgreSQL integration tests.
- **Still open:** Verify production Better Auth settings and proxy origins, explicitly protect sign-in from brute force, add audit-log writes, and add negative integration tests for issue tenant isolation, hierarchy, concurrent number allocation, typed custom fields, and real cookie flows.

## DB-05.1 Public Reference Review (2026-11-28)

- Added immutable-format public references for Organization, Workspace, Project, Team, Component, and Version while preserving UUID primary keys and foreign keys.
- Ref-based v1 route resolution validates organization → workspace → project → child-resource ownership before the existing membership and RBAC guards execute. Refs are not authorization credentials.
- Existing UUID route shapes have been replaced in v1 per product direction; client updates must deploy with the backend route change. No v2 routes are introduced.
- Existing Issue business logic remains unchanged; its routes now use the project ref hierarchy and issue keys, with the existing `IssueAccessGuard` resolving keys within the authorized project.
- Production rollout requires applying the additive migration and verifying backfill counts, format, and uniqueness in the target environment. No database reset or destructive migration is involved.
