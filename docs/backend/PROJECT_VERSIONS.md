# Project versions API

All routes require a Better Auth session, active organization and workspace membership for the project, and the listed permission. Version refs are resolved within the referenced project.

| Method  | Path                                                      | Permission                |
| ------- | --------------------------------------------------------- | ------------------------- |
| `POST`  | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/versions`                    | `project:manage_versions` |
| `GET`   | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/versions`                    | `project:read`            |
| `GET`   | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/versions/:versionRef`         | `project:read`            |
| `PATCH` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/versions/:versionRef`         | `project:manage_versions` |
| `POST`  | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/versions/:versionRef/release` | `project:manage_versions` |

Create a version:

```http
POST /api/v1/orgs/ORG_REF/workspaces/WORKSPACE_REF/projects/PROJECT_REF/versions
Content-Type: application/json
Cookie: better-auth.session_token=SESSION_COOKIE

{
  "name": "v1.0",
  "description": "First release",
  "releaseDate": "2027-03-01"
}
```

Version names are trimmed and unique within a project. Release dates are optional ISO date strings. The release action sets `isReleased` to `true` and fills `releaseDate` with the current time when no date was set. Version archival is not exposed because the existing schema has no archive field.
