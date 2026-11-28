# Project members API

All routes require a Better Auth session, active organization and workspace membership for the project, and the listed project permission.

| Method   | Path                                               | Permission                                          |
| -------- | -------------------------------------------------- | --------------------------------------------------- |
| `GET`    | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/members`              | `project:read`                                      |
| `GET`    | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/members/me`           | `project:read`                                      |
| `POST`   | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/members`              | `project:manage_members` and `project:assign_roles` |
| `PATCH`  | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/members/:userId/role` | `project:manage_members` and `project:assign_roles` |
| `DELETE` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/members/:userId`      | `project:manage_members`                            |

Add a member with:

```http
POST /api/v1/orgs/ORG_REF/workspaces/WORKSPACE_REF/projects/PROJECT_REF/members
Content-Type: application/json
Cookie: better-auth.session_token=SESSION_COOKIE

{
  "userId": "USER_ID",
  "roleKey": "project_member"
}
```

`roleKey` defaults to `project_member`. Supported roles are `project_lead`, `project_member`, and `project_viewer`. The target user must be an active member of both the parent organization and workspace. Membership and role assignment are created in one transaction. Duplicate membership returns `409`.

Only users with workspace role-assignment permission may assign `project_lead`. The project-level `project:assign_roles` permission alone is insufficient, which prevents a project lead from granting another user the same elevated role.

`GET .../members/me` returns the caller's membership and assigned project roles, or `null` when the caller is not a project member. Workspace-level project readers can read project details even when they do not have a project membership row.

Removing a project member deletes both the membership and its project role assignments in one transaction. It does not remove the user's organization or workspace membership.
