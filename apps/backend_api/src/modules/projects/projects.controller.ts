import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  Version,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ReferenceResolutionGuard } from '../../common/references/reference-resolution.guard.js';
import { AuthGuard } from '../../lib/better-auth/auth.guard.js';
import type { AuthenticatedUser } from '../../lib/better-auth/auth.types.js';
import { CurrentUser } from '../../lib/better-auth/current-user.decorator.js';
import { PermissionGuard } from '../authz/permission.guard.js';
import { PERMISSIONS } from '../authz/rbac.constants.js';
import { RequirePermissions } from '../authz/require-permissions.decorator.js';
import { ProjectMemberGuard } from '../authz/project-member.guard.js';
import { WorkspaceMemberGuard } from '../authz/workspace-member.guard.js';
import { AddProjectMemberDto } from './dto/add-project-member.dto.js';
import { CreateProjectComponentDto } from './dto/create-project-component.dto.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { CreateProjectVersionDto } from './dto/create-project-version.dto.js';
import { ProjectListQueryDto } from './dto/project-list-query.dto.js';
import { SetProjectTeamDto } from './dto/set-project-team.dto.js';
import { UpdateProjectComponentDto } from './dto/update-project-component.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';
import { UpdateProjectMemberRoleDto } from './dto/update-project-member-role.dto.js';
import { UpdateProjectVersionDto } from './dto/update-project-version.dto.js';
import { ProjectsService } from './projects.service.js';

@ApiTags('projects')
@ApiCookieAuth('better-auth.session_token')
@Controller()
@UseGuards(AuthGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, WorkspaceMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_CREATE)
  @ApiOperation({ summary: 'Create a project in a workspace' })
  create(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateProjectDto,
  ) {
    return this.projectsService.create(workspaceId, user.id, dto);
  }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, WorkspaceMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_READ)
  @ApiOperation({ summary: 'List projects in a workspace' })
  findAllInWorkspace(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Query() query: ProjectListQueryDto,
  ) {
    return this.projectsService.findAllInWorkspace(workspaceId, query);
  }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_READ)
  @ApiOperation({ summary: 'Get project details' })
  findOne(@Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.projectsService.findOne(projectId);
  }

  @Patch('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_UPDATE)
  @ApiOperation({ summary: 'Update project settings' })
  update(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(projectId, dto);
  }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/archive')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_ARCHIVE)
  @ApiOperation({ summary: 'Archive a project' })
  archive(@Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.projectsService.archive(projectId);
  }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/restore')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_ARCHIVE)
  @ApiOperation({ summary: 'Restore an archived project' })
  restore(@Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.projectsService.restore(projectId);
  }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/team')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_READ)
  @ApiOperation({ summary: 'Get the project team' })
  getTeam(@Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.projectsService.getTeam(projectId);
  }

  @Patch('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/team')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_MANAGE_TEAM)
  @ApiOperation({ summary: 'Assign or change the project team' })
  setTeam(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: SetProjectTeamDto,
  ) {
    return this.projectsService.setTeam(projectId, dto);
  }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/members/me')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_READ)
  @ApiOperation({ summary: 'Get the current user project membership' })
  getCurrentMember(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.projectsService.getCurrentMember(projectId, user.id);
  }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/members')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_READ)
  @ApiOperation({ summary: 'List project members' })
  listMembers(@Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.projectsService.listMembers(projectId);
  }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/members')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(
    PERMISSIONS.PROJECT_MANAGE_MEMBERS,
    PERMISSIONS.PROJECT_ASSIGN_ROLES,
  )
  @ApiOperation({ summary: 'Add a project member' })
  addMember(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AddProjectMemberDto,
  ) {
    return this.projectsService.addMember(projectId, user.id, dto);
  }

  @Patch('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/members/:userId/role')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(
    PERMISSIONS.PROJECT_MANAGE_MEMBERS,
    PERMISSIONS.PROJECT_ASSIGN_ROLES,
  )
  @ApiOperation({ summary: 'Change a project member role' })
  updateMemberRole(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProjectMemberRoleDto,
  ) {
    return this.projectsService.updateMemberRole(
      projectId,
      user.id,
      userId,
      dto,
    );
  }

  @Delete('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/members/:userId')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_MANAGE_MEMBERS)
  @ApiOperation({ summary: 'Remove a project member' })
  removeMember(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('userId') userId: string,
  ) {
    return this.projectsService.removeMember(projectId, userId);
  }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/components')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_MANAGE_COMPONENTS)
  @ApiOperation({ summary: 'Create a project component' })
  createComponent(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateProjectComponentDto,
  ) {
    return this.projectsService.createComponent(projectId, dto);
  }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/components')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_READ)
  @ApiOperation({ summary: 'List project components' })
  listComponents(@Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.projectsService.listComponents(projectId);
  }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/components/:componentRef')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_READ)
  @ApiOperation({ summary: 'Get a project component' })
  getComponent(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('componentId', ParseUUIDPipe) componentId: string,
  ) {
    return this.projectsService.getComponent(projectId, componentId);
  }

  @Patch('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/components/:componentRef')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_MANAGE_COMPONENTS)
  @ApiOperation({ summary: 'Update a project component' })
  updateComponent(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('componentId', ParseUUIDPipe) componentId: string,
    @Body() dto: UpdateProjectComponentDto,
  ) {
    return this.projectsService.updateComponent(projectId, componentId, dto);
  }

  @Delete('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/components/:componentRef')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_MANAGE_COMPONENTS)
  @ApiOperation({ summary: 'Delete a project component' })
  deleteComponent(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('componentId', ParseUUIDPipe) componentId: string,
  ) {
    return this.projectsService.deleteComponent(projectId, componentId);
  }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/versions')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_MANAGE_VERSIONS)
  @ApiOperation({ summary: 'Create a project version' })
  createVersion(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateProjectVersionDto,
  ) {
    return this.projectsService.createVersion(projectId, dto);
  }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/versions')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_READ)
  @ApiOperation({ summary: 'List project versions' })
  listVersions(@Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.projectsService.listVersions(projectId);
  }

  @Get('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/versions/:versionRef')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_READ)
  @ApiOperation({ summary: 'Get a project version' })
  getVersion(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
  ) {
    return this.projectsService.getVersion(projectId, versionId);
  }

  @Patch('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/versions/:versionRef')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_MANAGE_VERSIONS)
  @ApiOperation({ summary: 'Update a project version' })
  updateVersion(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: UpdateProjectVersionDto,
  ) {
    return this.projectsService.updateVersion(projectId, versionId, dto);
  }

  @Post('orgs/:orgRef/workspaces/:workspaceRef/projects/:projectRef/versions/:versionRef/release')
  @Version('1')
  @UseGuards(ReferenceResolutionGuard, ProjectMemberGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.PROJECT_MANAGE_VERSIONS)
  @ApiOperation({ summary: 'Release a project version' })
  releaseVersion(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
  ) {
    return this.projectsService.releaseVersion(projectId, versionId);
  }
}
