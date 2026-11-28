# Projects API

Project endpoints use the existing Better Auth session cookie. A request must first pass session validation. Workspace routes then require active organization and workspace membership. Project routes resolve the project, verify membership in its parent workspace and organization, and check the requested RBAC permission.

## Endpoints

| Method  | Path                                       | Permission            |
| ------- | ------------------------------------------ | --------------------- |
| `POST`  | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects` | `project:create`      |
| `GET`   | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects` | `project:read`        |
| `GET`   | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef`              | `project:read`        |
| `PATCH` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef`              | `project:update`      |
| `POST`  | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/archive`      | `project:archive`     |
| `POST`  | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/restore`      | `project:archive`     |
| `GET`   | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/team`         | `project:read`        |
| `PATCH` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/team`         | `project:manage_team` |

## Create a project

```http
POST /api/v1/orgs/ORG_REF/workspaces/WORKSPACE_REF/projects
Content-Type: application/json
Cookie: better-auth.session_token=SESSION_COOKIE

{
  "name": "Website Redesign",
  "key": "WEB",
  "description": "Refresh the public website",
  "teamRef": "team_0123456789abcdef0123456789abcdef",
  "workflowSchemeId": "SCHEME_UUID",
  "startDate": "2026-11-28",
  "dueDate": "2027-03-01"
}
```

The key is normalized to uppercase and must start with a letter followed by 1 to 11 letters or digits. PostgreSQL enforces key uniqueness per workspace, including concurrent create requests. A team or workflow scheme must belong to the same workspace. The creator becomes a project member with the `project_lead` role.

`startDate` and `dueDate` are optional ISO date strings. A due date cannot precede the start date. `teamRef`, `workflowSchemeId`, and `description` can be `null` to clear those values on update.

## List and filter projects

`GET /api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects` supports:

- `page`, default `1`
- `limit`, default `20`, maximum `100`
- `status`: `PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`, or `ARCHIVED`
- `teamRef`: workspace team public reference
- `search`: matches project name or key, case-insensitively

Archived projects are omitted unless `status=ARCHIVED` is requested. Responses include `items` and pagination `meta`.

## Update, archive, and restore

`PATCH /api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef` accepts the mutable project fields: `name`, `key`, `description`, `status`, `teamRef`, `workflowSchemeId`, `startDate`, and `dueDate`. Set `teamRef` or `workflowSchemeId` to `null` to clear them. `ARCHIVED` is only set through the archive operation.

Archive saves the previous status and changes status to `ARCHIVED`. Restore returns the project to its saved status. The saved status is stored in the additive `statusBeforeArchive` column.

## Project teams

The `GET` team route returns the assigned team or `null`. `PATCH /api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/team` accepts `{ "teamRef": "team_..." }` or `{ "teamRef": null }`. The team reference is resolved inside the project's workspace. The database also enforces this with its existing composite foreign key.

## RBAC roles

| Role                                   | Project permissions                                                                                   |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Workspace manager / organization admin | Create, read, update, archive, manage members and roles, assign teams, manage components and versions |
| Project lead                           | Read, update, archive, manage project members and roles, assign teams, manage components and versions |
| Project member                         | Read                                                                                                  |
| Project viewer                         | Read                                                                                                  |

Only a caller with workspace role-assignment permission can grant `project_lead`. A project lead cannot promote another user to project lead. All callers still need active membership in the project's organization and workspace.

## Errors

- `400`: invalid UUID, field validation failure, invalid date range, or cross-workspace team/workflow assignment
- `401`: missing or invalid Better Auth session
- `403`: missing tenant membership or permission
- `404`: project does not exist, or a child resource does not belong to the requested project
- `409`: duplicate project key, duplicate archive state, or invalid restore state
