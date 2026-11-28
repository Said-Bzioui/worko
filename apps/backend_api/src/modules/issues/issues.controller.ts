import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
  Version,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ReferenceResolutionGuard } from '../../common/references/reference-resolution.guard.js';
import { AuthGuard } from '../../lib/better-auth/auth.guard.js';
import type { AuthenticatedUser } from '../../lib/better-auth/auth.types.js';
import { CurrentUser } from '../../lib/better-auth/current-user.decorator.js';
import { IssueAccessGuard } from '../authz/issue-access.guard.js';
import { PermissionGuard } from '../authz/permission.guard.js';
import { ProjectMemberGuard } from '../authz/project-member.guard.js';
import { PERMISSIONS } from '../authz/rbac.constants.js';
import { RequirePermissions } from '../authz/require-permissions.decorator.js';
import { CreateIssueDto } from './dto/create-issue.dto.js';
import { CreateIssueLinkDto } from './dto/create-issue-link.dto.js';
import { CreateCustomFieldDto } from './dto/create-custom-field.dto.js';
import { CreateLabelDto } from './dto/create-label.dto.js';
import { IssueListQueryDto } from './dto/issue-list-query.dto.js';
import { SetCustomFieldValueDto } from './dto/set-custom-field-value.dto.js';
import { UpdateIssueDto } from './dto/update-issue.dto.js';
import { UpdateCustomFieldDto } from './dto/update-custom-field.dto.js';
import { UpdateLabelDto } from './dto/update-label.dto.js';
import { IssuesService } from './issues.service.js';

@ApiTags('issues')
@ApiCookieAuth('better-auth.session_token')
@Controller()
@UseGuards(AuthGuard)
export class IssuesController {
  constructor(private readonly issuesService: IssuesService) {}

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_CREATE)
  @ApiOperation({ summary: 'Create an issue' })
  create(@Param('projectId', ParseUUIDPipe) projectId: string, @CurrentUser() user: AuthenticatedUser, @Body() dto: CreateIssueDto) {
    return this.issuesService.create(projectId, user.id, dto);
  }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  @ApiOperation({ summary: 'List project issues' })
  list(@Param('projectId', ParseUUIDPipe) projectId: string, @Query() query: IssueListQueryDto) {
    return this.issuesService.list(projectId, query);
  }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  @ApiOperation({ summary: 'Get issue details' })
  get(@Param('issueId', ParseUUIDPipe) issueId: string) { return this.issuesService.findOne(issueId); }

  @Patch('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_UPDATE)
  @ApiOperation({ summary: 'Update an issue' })
  update(@Param('issueId', ParseUUIDPipe) issueId: string, @CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateIssueDto) {
    return this.issuesService.update(issueId, user.id, dto);
  }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/archive')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_DELETE)
  @ApiOperation({ summary: 'Soft-delete an issue' })
  archive(@Param('issueId', ParseUUIDPipe) issueId: string, @CurrentUser() user: AuthenticatedUser) { return this.issuesService.archive(issueId, user.id); }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/restore')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_DELETE)
  @ApiOperation({ summary: 'Restore a soft-deleted issue' })
  restore(@Param('issueId', ParseUUIDPipe) issueId: string, @CurrentUser() user: AuthenticatedUser) { return this.issuesService.restore(issueId, user.id); }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/transitions')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  listTransitions(@Param('issueId', ParseUUIDPipe) issueId: string) { return this.issuesService.listTransitions(issueId); }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/transitions/:transitionId')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_UPDATE)
  transition(@Param('issueId', ParseUUIDPipe) issueId: string, @Param('transitionId', ParseUUIDPipe) transitionId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.issuesService.changeStatus(issueId, transitionId, user.id);
  }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/parent/:parentIssueKey')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_HIERARCHY)
  setParent(@Param('issueId', ParseUUIDPipe) issueId: string, @Param('parentId', ParseUUIDPipe) parentId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.issuesService.setParent(issueId, parentId, user.id);
  }

  @Delete('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/parent')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_HIERARCHY)
  removeParent(@Param('issueId', ParseUUIDPipe) issueId: string, @CurrentUser() user: AuthenticatedUser) { return this.issuesService.setParent(issueId, null, user.id); }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/children')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  children(@Param('issueId', ParseUUIDPipe) issueId: string) { return this.issuesService.children(issueId); }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/ancestors')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  ancestors(@Param('issueId', ParseUUIDPipe) issueId: string) { return this.issuesService.ancestors(issueId); }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/descendants')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  descendants(@Param('issueId', ParseUUIDPipe) issueId: string) { return this.issuesService.descendants(issueId); }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/links')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_LINKS)
  createLink(@Param('issueId', ParseUUIDPipe) issueId: string, @CurrentUser() user: AuthenticatedUser, @Body() dto: CreateIssueLinkDto) { return this.issuesService.createLink(issueId, user.id, dto); }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/links')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  listLinks(@Param('issueId', ParseUUIDPipe) issueId: string) { return this.issuesService.listLinks(issueId); }

  @Delete('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/links/:linkId')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_LINKS)
  deleteLink(@Param('issueId', ParseUUIDPipe) issueId: string, @Param('linkId', ParseUUIDPipe) linkId: string, @CurrentUser() user: AuthenticatedUser) { return this.issuesService.deleteLink(issueId, linkId, user.id); }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/labels')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  listLabels(@Param('projectId', ParseUUIDPipe) projectId: string) { return this.issuesService.listLabels(projectId); }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/labels')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_LABELS)
  createLabel(@Param('projectId', ParseUUIDPipe) projectId: string, @CurrentUser() user: AuthenticatedUser, @Body() dto: CreateLabelDto) { return this.issuesService.createLabel(projectId, user.id, dto); }

  @Patch('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/labels/:labelId')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_LABELS)
  updateLabel(@Param('projectId', ParseUUIDPipe) projectId: string, @Param('labelId', ParseUUIDPipe) labelId: string, @CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateLabelDto) { return this.issuesService.updateLabel(projectId, labelId, user.id, dto); }

  @Delete('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/labels/:labelId')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_LABELS)
  deleteLabel(@Param('projectId', ParseUUIDPipe) projectId: string, @Param('labelId', ParseUUIDPipe) labelId: string, @CurrentUser() user: AuthenticatedUser) { return this.issuesService.deleteLabel(projectId, labelId, user.id); }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/labels/:labelId')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_LABELS)
  addLabel(@Param('issueId', ParseUUIDPipe) issueId: string, @Param('labelId', ParseUUIDPipe) labelId: string, @CurrentUser() user: AuthenticatedUser) { return this.issuesService.addLabel(issueId, labelId, user.id); }

  @Delete('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/labels/:labelId')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_LABELS)
  removeLabel(@Param('issueId', ParseUUIDPipe) issueId: string, @Param('labelId', ParseUUIDPipe) labelId: string, @CurrentUser() user: AuthenticatedUser) { return this.issuesService.removeLabel(issueId, labelId, user.id); }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/watchers/me')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_WATCHERS)
  watch(@Param('issueId', ParseUUIDPipe) issueId: string, @CurrentUser() user: AuthenticatedUser) { return this.issuesService.watch(issueId, user.id); }

  @Delete('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/watchers/me')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_WATCHERS)
  unwatch(@Param('issueId', ParseUUIDPipe) issueId: string, @CurrentUser() user: AuthenticatedUser) { return this.issuesService.unwatch(issueId, user.id); }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/watchers/me')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  isWatching(@Param('issueId', ParseUUIDPipe) issueId: string, @CurrentUser() user: AuthenticatedUser) { return this.issuesService.isWatching(issueId, user.id); }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/watchers')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  watchers(@Param('issueId', ParseUUIDPipe) issueId: string) { return this.issuesService.watchers(issueId); }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/custom-fields')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  customFields(@Param('projectId', ParseUUIDPipe) projectId: string) { return this.issuesService.listCustomFields(projectId); }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/custom-fields')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_CUSTOM_FIELDS)
  createCustomField(@Param('projectId', ParseUUIDPipe) projectId: string, @CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCustomFieldDto) { return this.issuesService.createCustomField(projectId, user.id, dto); }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/custom-fields/:fieldId')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  getCustomField(@Param('projectId', ParseUUIDPipe) projectId: string, @Param('fieldId', ParseUUIDPipe) fieldId: string) { return this.issuesService.getCustomField(projectId, fieldId); }

  @Patch('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/custom-fields/:fieldId')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_CUSTOM_FIELDS)
  updateCustomField(@Param('projectId', ParseUUIDPipe) projectId: string, @Param('fieldId', ParseUUIDPipe) fieldId: string, @CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateCustomFieldDto) { return this.issuesService.updateCustomField(projectId, fieldId, user.id, dto); }

  @Delete('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/custom-fields/:fieldId')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_MANAGE_CUSTOM_FIELDS)
  archiveCustomField(@Param('projectId', ParseUUIDPipe) projectId: string, @Param('fieldId', ParseUUIDPipe) fieldId: string, @CurrentUser() user: AuthenticatedUser) { return this.issuesService.archiveCustomField(projectId, fieldId, user.id); }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/custom-fields')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ)
  issueCustomFields(@Param('issueId', ParseUUIDPipe) issueId: string) { return this.issuesService.issueCustomFields(issueId); }

  @Put('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/custom-fields/:fieldId')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_UPDATE)
  setCustomFieldValue(@Param('issueId', ParseUUIDPipe) issueId: string, @Param('fieldId', ParseUUIDPipe) fieldId: string, @CurrentUser() user: AuthenticatedUser, @Body() dto: SetCustomFieldValueDto) { return this.issuesService.setCustomFieldValue(issueId, fieldId, user.id, dto); }

  @Delete('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/custom-fields/:fieldId')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_UPDATE)
  clearCustomFieldValue(@Param('issueId', ParseUUIDPipe) issueId: string, @Param('fieldId', ParseUUIDPipe) fieldId: string, @CurrentUser() user: AuthenticatedUser) { return this.issuesService.clearCustomFieldValue(issueId, fieldId, user.id); }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/issues/:issueKey/history')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, IssueAccessGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.ISSUE_READ_HISTORY)
  history(@Param('issueId', ParseUUIDPipe) issueId: string) { return this.issuesService.history(issueId); }
}
