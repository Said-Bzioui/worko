import { RoleScope } from '@said-bzioui/database';

export const PERMISSIONS = {
  ORGANIZATION_READ: 'organization:read',
  ORGANIZATION_UPDATE: 'organization:update',
  ORGANIZATION_MANAGE_MEMBERS: 'organization:manage_members',
  ORGANIZATION_ASSIGN_ROLES: 'organization:assign_roles',
  WORKSPACE_CREATE: 'workspace:create',
  WORKSPACE_READ: 'workspace:read',
  WORKSPACE_UPDATE: 'workspace:update',
  WORKSPACE_MANAGE_MEMBERS: 'workspace:manage_members',
  WORKSPACE_ASSIGN_ROLES: 'workspace:assign_roles',
  PROJECT_CREATE: 'project:create',
  PROJECT_READ: 'project:read',
  PROJECT_UPDATE: 'project:update',
  PROJECT_ARCHIVE: 'project:archive',
  PROJECT_MANAGE_MEMBERS: 'project:manage_members',
  PROJECT_ASSIGN_ROLES: 'project:assign_roles',
  PROJECT_MANAGE_TEAM: 'project:manage_team',
  PROJECT_MANAGE_COMPONENTS: 'project:manage_components',
  PROJECT_MANAGE_VERSIONS: 'project:manage_versions',
  ISSUE_CREATE: 'issue:create',
  ISSUE_READ: 'issue:read',
  ISSUE_UPDATE: 'issue:update',
  ISSUE_DELETE: 'issue:delete',
  ISSUE_ASSIGN: 'issue:assign',
  ISSUE_CHANGE_REPORTER: 'issue:change_reporter',
  ISSUE_CHANGE_TYPE: 'issue:change_type',
  ISSUE_MANAGE_HIERARCHY: 'issue:manage_hierarchy',
  ISSUE_MANAGE_LINKS: 'issue:manage_links',
  ISSUE_MANAGE_LABELS: 'issue:manage_labels',
  ISSUE_MANAGE_WATCHERS: 'issue:manage_watchers',
  ISSUE_MANAGE_CUSTOM_FIELDS: 'issue:manage_custom_fields',
  ISSUE_READ_HISTORY: 'issue:read_history',
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_DEFINITIONS: ReadonlyArray<{
  key: PermissionKey;
  resource: string;
  action: string;
  description: string;
}> = [
  { key: PERMISSIONS.ORGANIZATION_READ, resource: 'organization', action: 'read', description: 'Read organization details and members' },
  { key: PERMISSIONS.ORGANIZATION_UPDATE, resource: 'organization', action: 'update', description: 'Update organization settings' },
  { key: PERMISSIONS.ORGANIZATION_MANAGE_MEMBERS, resource: 'organization', action: 'manage_members', description: 'Add or remove organization members' },
  { key: PERMISSIONS.ORGANIZATION_ASSIGN_ROLES, resource: 'organization', action: 'assign_roles', description: 'Assign roles to organization members' },
  { key: PERMISSIONS.WORKSPACE_CREATE, resource: 'workspace', action: 'create', description: 'Create workspaces in an organization' },
  { key: PERMISSIONS.WORKSPACE_READ, resource: 'workspace', action: 'read', description: 'Read workspace details and members' },
  { key: PERMISSIONS.WORKSPACE_UPDATE, resource: 'workspace', action: 'update', description: 'Update workspace settings' },
  { key: PERMISSIONS.WORKSPACE_MANAGE_MEMBERS, resource: 'workspace', action: 'manage_members', description: 'Add or remove workspace members' },
  { key: PERMISSIONS.WORKSPACE_ASSIGN_ROLES, resource: 'workspace', action: 'assign_roles', description: 'Assign roles to workspace members' },
  { key: PERMISSIONS.PROJECT_CREATE, resource: 'project', action: 'create', description: 'Create projects in a workspace' },
  { key: PERMISSIONS.PROJECT_READ, resource: 'project', action: 'read', description: 'Read projects and their configuration' },
  { key: PERMISSIONS.PROJECT_UPDATE, resource: 'project', action: 'update', description: 'Update project settings' },
  { key: PERMISSIONS.PROJECT_ARCHIVE, resource: 'project', action: 'archive', description: 'Archive and restore projects' },
  { key: PERMISSIONS.PROJECT_MANAGE_MEMBERS, resource: 'project', action: 'manage_members', description: 'Manage project membership' },
  { key: PERMISSIONS.PROJECT_ASSIGN_ROLES, resource: 'project', action: 'assign_roles', description: 'Assign project roles' },
  { key: PERMISSIONS.PROJECT_MANAGE_TEAM, resource: 'project', action: 'manage_team', description: 'Assign a team to the project' },
  { key: PERMISSIONS.PROJECT_MANAGE_COMPONENTS, resource: 'project', action: 'manage_components', description: 'Manage project components' },
  { key: PERMISSIONS.PROJECT_MANAGE_VERSIONS, resource: 'project', action: 'manage_versions', description: 'Manage project versions' },
  { key: PERMISSIONS.ISSUE_CREATE, resource: 'issue', action: 'create', description: 'Create issues' },
  { key: PERMISSIONS.ISSUE_READ, resource: 'issue', action: 'read', description: 'Read issues' },
  { key: PERMISSIONS.ISSUE_UPDATE, resource: 'issue', action: 'update', description: 'Update issues' },
  { key: PERMISSIONS.ISSUE_DELETE, resource: 'issue', action: 'delete', description: 'Soft-delete and restore issues' },
  { key: PERMISSIONS.ISSUE_ASSIGN, resource: 'issue', action: 'assign', description: 'Assign issues' },
  { key: PERMISSIONS.ISSUE_CHANGE_REPORTER, resource: 'issue', action: 'change_reporter', description: 'Change issue reporter' },
  { key: PERMISSIONS.ISSUE_CHANGE_TYPE, resource: 'issue', action: 'change_type', description: 'Change issue type' },
  { key: PERMISSIONS.ISSUE_MANAGE_HIERARCHY, resource: 'issue', action: 'manage_hierarchy', description: 'Change issue hierarchy' },
  { key: PERMISSIONS.ISSUE_MANAGE_LINKS, resource: 'issue', action: 'manage_links', description: 'Manage issue relationships' },
  { key: PERMISSIONS.ISSUE_MANAGE_LABELS, resource: 'issue', action: 'manage_labels', description: 'Manage project labels and issue labels' },
  { key: PERMISSIONS.ISSUE_MANAGE_WATCHERS, resource: 'issue', action: 'manage_watchers', description: 'Manage issue watchers' },
  { key: PERMISSIONS.ISSUE_MANAGE_CUSTOM_FIELDS, resource: 'issue', action: 'manage_custom_fields', description: 'Manage project custom fields and values' },
  { key: PERMISSIONS.ISSUE_READ_HISTORY, resource: 'issue', action: 'read_history', description: 'Read issue change history' },
];

const ISSUE_READ_PERMISSIONS = [PERMISSIONS.ISSUE_READ, PERMISSIONS.ISSUE_READ_HISTORY] as const;
const ISSUE_MEMBER_PERMISSIONS = [
  ...ISSUE_READ_PERMISSIONS,
  PERMISSIONS.ISSUE_CREATE,
  PERMISSIONS.ISSUE_UPDATE,
  PERMISSIONS.ISSUE_ASSIGN,
  PERMISSIONS.ISSUE_MANAGE_HIERARCHY,
  PERMISSIONS.ISSUE_MANAGE_LINKS,
  PERMISSIONS.ISSUE_MANAGE_LABELS,
  PERMISSIONS.ISSUE_MANAGE_WATCHERS,
] as const;
const ISSUE_MANAGER_PERMISSIONS = [
  ...ISSUE_MEMBER_PERMISSIONS,
  PERMISSIONS.ISSUE_DELETE,
  PERMISSIONS.ISSUE_CHANGE_REPORTER,
  PERMISSIONS.ISSUE_CHANGE_TYPE,
  PERMISSIONS.ISSUE_MANAGE_CUSTOM_FIELDS,
] as const;

export const ROLE_KEYS = {
  ORG_ADMIN: 'org_admin',
  ORG_MEMBER: 'org_member',
  WS_MANAGER: 'ws_manager',
  WS_MEMBER: 'ws_member',
  PROJECT_LEAD: 'project_lead',
  PROJECT_MEMBER: 'project_member',
  PROJECT_VIEWER: 'project_viewer',
} as const;

export type SystemRoleKey = (typeof ROLE_KEYS)[keyof typeof ROLE_KEYS];

export const SYSTEM_ROLE_DEFINITIONS: ReadonlyArray<{
  key: SystemRoleKey;
  name: string;
  scope: RoleScope;
  description: string;
  permissions: readonly PermissionKey[];
}> = [
  {
    key: ROLE_KEYS.ORG_ADMIN,
    name: 'Organization Admin',
    scope: RoleScope.ORGANIZATION,
    description: 'Full administrative access across the organization and its workspaces',
    permissions: [
      PERMISSIONS.ORGANIZATION_READ,
      PERMISSIONS.ORGANIZATION_UPDATE,
      PERMISSIONS.ORGANIZATION_MANAGE_MEMBERS,
      PERMISSIONS.ORGANIZATION_ASSIGN_ROLES,
      PERMISSIONS.WORKSPACE_CREATE,
      PERMISSIONS.WORKSPACE_READ,
      PERMISSIONS.WORKSPACE_UPDATE,
      PERMISSIONS.WORKSPACE_MANAGE_MEMBERS,
      PERMISSIONS.WORKSPACE_ASSIGN_ROLES,
      PERMISSIONS.PROJECT_CREATE,
      PERMISSIONS.PROJECT_READ,
      PERMISSIONS.PROJECT_UPDATE,
      PERMISSIONS.PROJECT_ARCHIVE,
      PERMISSIONS.PROJECT_MANAGE_MEMBERS,
      PERMISSIONS.PROJECT_ASSIGN_ROLES,
      PERMISSIONS.PROJECT_MANAGE_TEAM,
      PERMISSIONS.PROJECT_MANAGE_COMPONENTS,
      PERMISSIONS.PROJECT_MANAGE_VERSIONS,
      ...ISSUE_MANAGER_PERMISSIONS,
    ],
  },
  {
    key: ROLE_KEYS.ORG_MEMBER,
    name: 'Organization Member',
    scope: RoleScope.ORGANIZATION,
    description: 'Standard organization member with read access',
    permissions: [
      PERMISSIONS.ORGANIZATION_READ,
      PERMISSIONS.WORKSPACE_READ,
      PERMISSIONS.PROJECT_READ,
      ...ISSUE_READ_PERMISSIONS,
    ],
  },
  {
    key: ROLE_KEYS.WS_MANAGER,
    name: 'Workspace Manager',
    scope: RoleScope.WORKSPACE,
    description: 'Manage workspace settings, members, and roles',
    permissions: [
      PERMISSIONS.WORKSPACE_READ,
      PERMISSIONS.WORKSPACE_UPDATE,
      PERMISSIONS.WORKSPACE_MANAGE_MEMBERS,
      PERMISSIONS.WORKSPACE_ASSIGN_ROLES,
      PERMISSIONS.PROJECT_CREATE,
      PERMISSIONS.PROJECT_READ,
      PERMISSIONS.PROJECT_UPDATE,
      PERMISSIONS.PROJECT_ARCHIVE,
      PERMISSIONS.PROJECT_MANAGE_MEMBERS,
      PERMISSIONS.PROJECT_ASSIGN_ROLES,
      PERMISSIONS.PROJECT_MANAGE_TEAM,
      PERMISSIONS.PROJECT_MANAGE_COMPONENTS,
      PERMISSIONS.PROJECT_MANAGE_VERSIONS,
      ...ISSUE_MANAGER_PERMISSIONS,
    ],
  },
  {
    key: ROLE_KEYS.WS_MEMBER,
    name: 'Workspace Member',
    scope: RoleScope.WORKSPACE,
    description: 'Standard workspace member with read access',
    permissions: [
      PERMISSIONS.WORKSPACE_READ,
      PERMISSIONS.PROJECT_READ,
      ...ISSUE_READ_PERMISSIONS,
    ],
  },
  {
    key: ROLE_KEYS.PROJECT_LEAD,
    name: 'Project Lead',
    scope: RoleScope.PROJECT,
    description: 'Manage project settings, members, team, components, and versions',
    permissions: [
      PERMISSIONS.PROJECT_READ,
      PERMISSIONS.PROJECT_UPDATE,
      PERMISSIONS.PROJECT_ARCHIVE,
      PERMISSIONS.PROJECT_MANAGE_MEMBERS,
      PERMISSIONS.PROJECT_ASSIGN_ROLES,
      PERMISSIONS.PROJECT_MANAGE_TEAM,
      PERMISSIONS.PROJECT_MANAGE_COMPONENTS,
      PERMISSIONS.PROJECT_MANAGE_VERSIONS,
      ...ISSUE_MANAGER_PERMISSIONS,
    ],
  },
  {
    key: ROLE_KEYS.PROJECT_MEMBER,
    name: 'Project Member',
    scope: RoleScope.PROJECT,
    description: 'Read project details',
    permissions: [...ISSUE_MEMBER_PERMISSIONS],
  },
  {
    key: ROLE_KEYS.PROJECT_VIEWER,
    name: 'Project Viewer',
    scope: RoleScope.PROJECT,
    description: 'Read-only project access',
    permissions: [...ISSUE_READ_PERMISSIONS],
  },
];
