import { Global, Module } from '@nestjs/common';
import { AuthzService } from './authz.service.js';
import { IssueAccessGuard } from './issue-access.guard.js';
import { OrgMemberGuard } from './org-member.guard.js';
import { PermissionGuard } from './permission.guard.js';
import { ProjectMemberGuard } from './project-member.guard.js';
import { WorkspaceMemberGuard } from './workspace-member.guard.js';

@Global()
@Module({
  providers: [
    AuthzService,
    IssueAccessGuard,
    OrgMemberGuard,
    WorkspaceMemberGuard,
    PermissionGuard,
    ProjectMemberGuard,
  ],
  exports: [
    AuthzService,
    IssueAccessGuard,
    OrgMemberGuard,
    WorkspaceMemberGuard,
    PermissionGuard,
    ProjectMemberGuard,
  ],
})
export class AuthzModule {}
