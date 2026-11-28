# Project components API

Every route requires a Better Auth session, active organization and workspace membership for the project, and the listed permission. Component refs are resolved within the referenced project, so a component from another project is not accessible through this route.

| Method   | Path                                                  | Permission                  |
| -------- | ----------------------------------------------------- | --------------------------- |
| `POST`   | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/components`              | `project:manage_components` |
| `GET`    | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/components`              | `project:read`              |
| `GET`    | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/components/:componentRef` | `project:read`              |
| `PATCH`  | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/components/:componentRef` | `project:manage_components` |
| `DELETE` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/components/:componentRef` | `project:manage_components` |

Create a component:

```http
POST /api/v1/orgs/ORG_REF/workspaces/WORKSPACE_REF/projects/PROJECT_REF/components
Content-Type: application/json
Cookie: better-auth.session_token=SESSION_COOKIE

{
  "name": "API",
  "description": "Backend APIs"
}
```

Names are trimmed and unique within a project. `description` is optional and may be set to `null`. Creating another component with the same project and name returns `409`. A component ID that belongs to a different project returns `404`.
