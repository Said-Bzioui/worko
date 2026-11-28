# Issue Management API

All routes use the existing Better Auth HTTP-only session cookie. Issue routes resolve the issue to its project/workspace, require active organization and workspace membership, then check project-scoped RBAC. Nested resources are always constrained to that issue, project, or workspace.

## Core issues

| Method | Path | Permission |
|---|---|---|
| `POST` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues` | `issue:create` |
| `GET` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues` | `issue:read` |
| `GET` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey` | `issue:read` |
| `PATCH` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey` | `issue:update`; extra fields also require `issue:assign`, `issue:change_reporter`, or `issue:change_type` |
| `POST` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/archive` | `issue:delete` |
| `POST` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/restore` | `issue:delete` |
| `GET` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/transitions` | `issue:read` |
| `POST` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/transitions/:transitionId` | `issue:update` |

Issue keys are returned as `PROJECTKEY-<issueNumber>`. `issueNumber` comes from incrementing `Project.nextIssueNumber` atomically in the same PostgreSQL transaction that creates the issue. The `(projectId, issueNumber)` unique index remains the final safeguard. No `MAX(issueNumber) + 1` allocation is used. To preserve existing issue keys, a project key cannot be changed after its first issue exists.

Create accepts `title`, JSON `description`, `type`, optional `priority`, `parentId`, `assigneeId`, `statusId`, `storyPoints`, `startDate`, `dueDate`, and typed `customFieldValues`. The creator and initial reporter are the authenticated user, and are stored separately. Changing reporter later requires `issue:change_reporter`. A custom `statusId` must belong to the workflow mapped to that project and issue type. Status changes use workflow transitions and append a `WorkflowTransitionLog`.

List supports the standard `page`/`limit` pagination plus `type`, `priority`, `statusId`, `assigneeId`, `parentId`, and title `search`. Soft-deleted issues are omitted. Story points are supported by the current schema; separate time-tracking estimates are not stored in this schema.

## Hierarchy

| Method | Path | Permission |
|---|---|---|
| `POST` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/parent/:parentId` | `issue:manage_hierarchy` |
| `DELETE` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/parent` | `issue:manage_hierarchy` |
| `GET` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/children` | `issue:read` |
| `GET` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/ancestors` | `issue:read` |
| `GET` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/descendants` | `issue:read` |

The current schema uses the fixed `IssueType` enum. The default levels are Initiative → Epic → Story → Task-like types (`TASK`, `BUG`, `IMPROVEMENT`, `FEATURE`, `REQUEST`) → Subtask. Parent/type changes are serialized on the project row and validated transactionally. Same-project and cycle triggers/checks in PostgreSQL remain enabled.

## Links, labels, and watchers

| Method | Path | Permission |
|---|---|---|
| `POST` / `GET` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/links` | `issue:manage_links` / `issue:read` |
| `DELETE` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/links/:linkId` | `issue:manage_links` |
| `GET` / `POST` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/labels` | `issue:read` / `issue:manage_labels` |
| `PATCH` / `DELETE` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/labels/:labelId` | `issue:manage_labels` |
| `POST` / `DELETE` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/labels/:labelId` | `issue:manage_labels` |
| `GET` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/watchers` | `issue:read` |
| `GET` / `POST` / `DELETE` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/watchers/me` | `issue:read` / `issue:manage_watchers` |

Issue links preserve the stored direction and existing unique/self-link constraints. Both ends must be active issues in the same project. Labels are workspace-scoped by the existing schema and can only be attached to issues in that workspace. Workspace label names remain unique. Watch/unwatch is idempotent and callers can only change their own watcher record; the unique `(issueKey, userId)` constraint prevents duplicates.

## Custom fields

| Method | Path | Permission |
|---|---|---|
| `GET` / `POST` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/custom-fields` | `issue:read` / `issue:manage_custom_fields` |
| `GET` / `PATCH` / `DELETE` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/custom-fields/:fieldId` | `issue:read` / `issue:manage_custom_fields` |
| `GET` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/custom-fields` | `issue:read` |
| `PUT` / `DELETE` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/custom-fields/:fieldId` | `issue:update` |

Creating a field also enables it for the selected project. `isRequired` is stored on `ProjectCustomField` and checked when creating issues. Required fields cannot be cleared and cannot be made required if active project issues are missing values. `SELECT` and `MULTI_SELECT` require options; selected options must belong to the field. Other supported schema types (`TEXT`, `NUMBER`, `BOOLEAN`, `DATE`, `URL`, `USER`, `JSON`) are validated before persistence. The database typed-value trigger remains in place.

Deleting a field archives it through `archivedAt` and detaches its project assignments while retaining historical values. The enum and archive-column migration is additive.

## History and authorization

| Method | Path | Permission |
|---|---|---|
| `GET` | `/api/v1/orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/history` | `issue:read_history` |

Issue creation, field updates, transitions, archive/restore, hierarchy, links, labels, watchers, and custom-field values write `IssueHistory` and `Activity` records in the same transaction as the mutation. Project label create/update/delete also writes `Activity` records.

Organization admins and workspace managers receive issue-manager permissions; project leads receive issue-manager permissions; project members receive issue read/create/update and collaboration permissions; project viewers receive read/history only. Reporter changes, type changes, deletion, and custom-field configuration remain manager-only.
