# API Route Conventions

WORKO currently uses URI versioning under `/api/v1`. Resource routes use public references, while services, Prisma relations, and authorization guards continue to use internal primary keys after scoped resolution.

## Public paths

- Organizations: `/api/v1/orgs/:orgRef`
- Workspaces: `/api/v1/orgs/:orgRef/workspaces/:workspaceRef`
- Projects: `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef`
- Project subresources: append `/members`, `/components/:componentRef`, or `/versions/:versionRef` to the full project path.
- Issues: append `/issues/:issueKey` to the full project path. Existing issue business operations are unchanged; only route identifiers and scoped resolution follow this convention.

Public resource path parameters must use `orgRef`, `workspaceRef`, `projectRef`, `teamRef`, `componentRef`, or `versionRef`. `userId` remains an identity parameter for member operations; it is not a tenant resource path.

## Resolution and access checks

`ReferenceResolutionGuard` validates ref format and resolves children within their supplied parents. It maps resolved IDs to the existing canonical route parameter names for current services and guards. The existing Better Auth guard, membership guards, PermissionGuard, RBAC, and resource ownership checks still run. A ref never grants access on its own. Unknown, malformed, or parent-mismatched references return Not Found.

## Creating resources

The API generates refs server-side with the centralized registry and cryptographic generator. Clients must not provide refs. Ref fields have database uniqueness and format constraints. Existing IDs and foreign keys remain internal to the relational model.

## Compatibility

DB-05.1 changes resource URL shapes while retaining `/api/v1`, as directed by product. Deploy backend and clients together. Existing UUID-based URLs are not aliases. Client integrators should update URLs to read and use each resource's `ref` value.

The current Team model has no Team controller/service. DB-05.1 reserves and seeds the `team_` ref convention but does not invent additional Team business endpoints.
