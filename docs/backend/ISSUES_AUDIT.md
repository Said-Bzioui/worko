# DB-06 Issue Engine Repository Audit

## Existing infrastructure

- `Issue`, `IssueLink`, `IssueWatcher`, `Label`, `IssueLabel`, `CustomField`, `CustomFieldOption`, `ProjectCustomField`, and `IssueCustomFieldValue` already exist in the multi-file Prisma schema. Reuse these models.
- `Comment`, `Attachment`, `Activity`, and `IssueHistory` also already exist. Do not create duplicate collaboration or history tables.
- `Issue.issueNumber` is unique per project. `Project.nextIssueNumber` is a transactional counter candidate; never allocate with `MAX(issueNumber) + 1`.
- The database already has a same-project/cycle prevention trigger for parent issues, a self-parent check, a same-project/workspace project FK, a same-workspace status FK, and a typed custom-field value trigger. Preserve these constraints.
- Existing Project APIs provide Better Auth session validation, active organization/workspace membership checks, project RBAC, DTO validation conventions, and PostgreSQL integration-test patterns.

## Implementation gaps

- There is no NestJS issue module/controller/service or API-level issue authorization.
- No issue-specific permissions exist yet. Add them to the central RBAC catalog and use the existing guards.
- Issue keys are not stored separately; derive them from the current project key and issue number in API responses (`PROJECTKEY-123`).
- `Issue` previously stored only `reporterId`, not a distinct creator. Add `createdById`; existing rows use `reporterId` as the best available backfill because the original creator was not recorded.
- The schema has a fixed `IssueType` enum and no configurable hierarchy metadata. Use the currently represented hierarchy types and keep parent/child validation centralized so configurable types can replace those rules later.
- `IssueLinkType` lacks the requested `IS_BLOCKED_BY` and `CLONES` values. Add them additively while retaining existing types.
- `CustomField` has no archive marker. Add nullable `archivedAt` rather than hard deleting field definitions that may still be referenced by historical values.
- Story points are supported. Dedicated original-estimate/time-spent fields are not present, so do not invent time tracking storage in this phase.
- `ProjectCustomField.isRequired` exists; enforce it when creating issues and when setting/clearing values.
- No issue write path records `IssueHistory` or `Activity`. Add append-only application writes in the same transactions as issue and relationship changes.
- Comments and attachments have tables but no API modules. The supplied DB-06 request does not specify their CRUD operations; avoid adding endpoints without a requirement.

## Security boundary

All issue queries and mutations must resolve the issue to its project and workspace, then require the existing Better Auth session, active organization and workspace membership, and a central RBAC permission. Child resources (links, labels, fields, watchers) must be queried using the parent issue/project IDs so a foreign ID cannot cross tenant boundaries.

## Request boundary

The supplied DB-06 request ends during the custom-field required-value rule. Implementation follows the issue, hierarchy, relationship, label, watcher, and custom-field requirements received in the message.
