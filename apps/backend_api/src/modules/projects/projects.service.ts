import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MembershipStatus,
  Prisma,
  ProjectStatus,
  RoleScope,
} from '@said-bzioui/database';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuthzService } from '../authz/authz.service.js';
import { ReferenceService } from '../../common/references/reference.service.js';
import { PERMISSIONS, ROLE_KEYS } from '../authz/rbac.constants.js';
import type { AddProjectMemberDto } from './dto/add-project-member.dto.js';
import type { CreateProjectComponentDto } from './dto/create-project-component.dto.js';
import type { CreateProjectDto } from './dto/create-project.dto.js';
import type { CreateProjectVersionDto } from './dto/create-project-version.dto.js';
import type { ProjectListQueryDto } from './dto/project-list-query.dto.js';
import type { SetProjectTeamDto } from './dto/set-project-team.dto.js';
import type { UpdateProjectComponentDto } from './dto/update-project-component.dto.js';
import type { UpdateProjectDto } from './dto/update-project.dto.js';
import type { UpdateProjectMemberRoleDto } from './dto/update-project-member-role.dto.js';
import type { UpdateProjectVersionDto } from './dto/update-project-version.dto.js';

const PROJECT_LEAD_ROLE = ROLE_KEYS.PROJECT_LEAD;
const PROJECT_MEMBER_ROLE = ROLE_KEYS.PROJECT_MEMBER;

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authzService: AuthzService,
    private readonly references: ReferenceService,
  ) {}

  async create(workspaceId: string, creatorId: string, dto: CreateProjectDto) {
    this.validateDateRange(dto.startDate, dto.dueDate);
    const team = dto.teamRef
      ? await this.references.findTeamByRef(dto.teamRef, workspaceId)
      : null;
    await this.assertWorkflowSchemeInWorkspace(
      workspaceId,
      dto.workflowSchemeId,
    );

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.authzService.ensureSystemRbac(tx);
        const leadRole = await tx.role.findUniqueOrThrow({
          where: { key: PROJECT_LEAD_ROLE },
        });
        const project = await tx.project.create({
          data: {
            ref: this.references.generate('project'),
            workspaceId,
            name: dto.name.trim(),
            key: dto.key.trim().toUpperCase(),
            description: dto.description?.trim() || null,
            teamId: team?.id ?? null,
            workflowSchemeId: dto.workflowSchemeId || null,
            startDate: dto.startDate ? new Date(dto.startDate) : null,
            dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
          },
          include: { team: true, workflowScheme: true },
        });

        await tx.projectMember.create({
          data: { projectId: project.id, userId: creatorId },
        });
        await tx.projectRoleAssignment.create({
          data: {
            projectId: project.id,
            userId: creatorId,
            roleId: leadRole.id,
          },
        });

        return project;
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) {
        throw new ConflictException(
          `Project key "${dto.key.trim().toUpperCase()}" already exists in this workspace`,
        );
      }
      throw error;
    }
  }

  async findAllInWorkspace(workspaceId: string, query: ProjectListQueryDto) {
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.ProjectWhereInput = {
      workspaceId,
      ...(query.status
        ? { status: query.status }
        : { status: { not: ProjectStatus.ARCHIVED } }),
      ...(query.teamRef
        ? { teamId: (await this.references.findTeamByRef(query.teamRef, workspaceId)).id }
        : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search.trim(), mode: 'insensitive' } },
              { key: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          team: { select: { id: true, ref: true, name: true, key: true } },
          workflowScheme: { select: { id: true, name: true } },
          _count: {
            select: { members: true, components: true, versions: true },
          },
        },
      }),
      this.prisma.project.count({ where }),
    ]);

    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async findOne(projectId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: {
        team: { select: { id: true, ref: true, name: true, key: true } },
        workflowScheme: { select: { id: true, name: true, description: true } },
        _count: {
          select: {
            members: true,
            components: true,
            versions: true,
            issues: true,
          },
        },
      },
    });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async update(projectId: string, dto: UpdateProjectDto) {
    const current = await this.findOne(projectId);
    if (current.status === ProjectStatus.ARCHIVED && dto.status !== undefined) {
      throw new ConflictException(
        'Restore the project before changing its status',
      );
    }
    const startDate =
      dto.startDate === undefined
        ? current.startDate
        : dto.startDate
          ? new Date(dto.startDate)
          : null;
    const dueDate =
      dto.dueDate === undefined
        ? current.dueDate
        : dto.dueDate
          ? new Date(dto.dueDate)
          : null;
    this.validateDateRange(startDate, dueDate);

    const resolvedTeamId = dto.teamRef === undefined
      ? undefined
      : dto.teamRef === null
        ? null
        : (await this.references.findTeamByRef(dto.teamRef, current.workspaceId)).id;
    if (dto.workflowSchemeId !== undefined) {
      await this.assertWorkflowSchemeInWorkspace(
        current.workspaceId,
        dto.workflowSchemeId,
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const nextKey = dto.key?.trim().toUpperCase();
        if (nextKey !== undefined && nextKey !== current.key) {
          await this.lockProject(tx, projectId);
          const issueCount = await tx.issue.count({ where: { projectId } });
          if (issueCount > 0) {
            throw new ConflictException(
              'Project key cannot change after issues exist because it prefixes issue keys',
            );
          }
        }
        return tx.project.update({
          where: { id: projectId },
          data: {
            ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
            ...(nextKey !== undefined ? { key: nextKey } : {}),
            ...(dto.description !== undefined
              ? { description: dto.description?.trim() || null }
              : {}),
            ...(dto.status !== undefined ? { status: dto.status } : {}),
            ...(resolvedTeamId !== undefined ? { teamId: resolvedTeamId } : {}),
            ...(dto.workflowSchemeId !== undefined
              ? { workflowSchemeId: dto.workflowSchemeId || null }
              : {}),
            ...(dto.startDate !== undefined ? { startDate } : {}),
            ...(dto.dueDate !== undefined ? { dueDate } : {}),
          },
          include: { team: true, workflowScheme: true },
        });
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) {
        throw new ConflictException(
          'A project with this key already exists in the workspace',
        );
      }
      throw error;
    }
  }

  async archive(projectId: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockProject(tx, projectId);
      const project = await tx.project.findUnique({ where: { id: projectId } });
      if (!project) throw new NotFoundException('Project not found');
      if (project.status === ProjectStatus.ARCHIVED) {
        throw new ConflictException('Project is already archived');
      }
      return tx.project.update({
        where: { id: projectId },
        data: {
          statusBeforeArchive: project.status,
          status: ProjectStatus.ARCHIVED,
        },
      });
    });
  }

  async restore(projectId: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockProject(tx, projectId);
      const project = await tx.project.findUnique({ where: { id: projectId } });
      if (!project) throw new NotFoundException('Project not found');
      if (project.status !== ProjectStatus.ARCHIVED) {
        throw new ConflictException('Project is not archived');
      }
      return tx.project.update({
        where: { id: projectId },
        data: {
          status: project.statusBeforeArchive ?? ProjectStatus.PLANNING,
          statusBeforeArchive: null,
        },
      });
    });
  }

  async getTeam(projectId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { team: true },
    });
    if (!project) throw new NotFoundException('Project not found');
    return project.team;
  }

  async setTeam(projectId: string, dto: SetProjectTeamDto) {
    const project = await this.findOne(projectId);
    const teamId = dto.teamRef == null
      ? null
      : (await this.references.findTeamByRef(dto.teamRef, project.workspaceId)).id;
    return this.prisma.project.update({
      where: { id: projectId },
      data: { teamId },
      include: { team: true },
    });
  }

  async listMembers(projectId: string) {
    const [members, assignments] = await this.prisma.$transaction([
      this.prisma.projectMember.findMany({
        where: { projectId },
        orderBy: { user: { name: 'asc' } },
        include: {
          user: { select: { id: true, name: true, email: true, image: true } },
        },
      }),
      this.prisma.projectRoleAssignment.findMany({
        where: { projectId },
        include: { role: { select: { id: true, key: true, name: true } } },
      }),
    ]);

    const roleMap = new Map<
      string,
      Array<{ id: string; key: string; name: string }>
    >();
    for (const assignment of assignments) {
      const roles = roleMap.get(assignment.userId) ?? [];
      roles.push(assignment.role);
      roleMap.set(assignment.userId, roles);
    }
    return members.map((member) => ({
      ...member,
      roles: roleMap.get(member.userId) ?? [],
    }));
  }

  async getCurrentMember(projectId: string, userId: string) {
    const member = await this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
    });
    if (!member) return null;
    const roles = await this.prisma.projectRoleAssignment.findMany({
      where: { projectId, userId },
      include: { role: { select: { id: true, key: true, name: true } } },
    });
    return { ...member, roles: roles.map(({ role }) => role) };
  }

  async addMember(
    projectId: string,
    actorId: string,
    dto: AddProjectMemberDto,
  ) {
    const project = await this.findOne(projectId);
    const roleKey = dto.roleKey ?? PROJECT_MEMBER_ROLE;
    await this.assertProjectRoleAssignable(
      actorId,
      project.workspaceId,
      roleKey,
    );

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.assertWorkspaceMembership(
          tx,
          dto.userId,
          project.workspaceId,
        );
        await this.authzService.ensureSystemRbac(tx);
        const role = await this.findProjectRole(tx, roleKey);
        const member = await tx.projectMember.create({
          data: { projectId, userId: dto.userId },
          include: {
            user: {
              select: { id: true, name: true, email: true, image: true },
            },
          },
        });
        await tx.projectRoleAssignment.create({
          data: { projectId, userId: dto.userId, roleId: role.id },
        });
        return {
          ...member,
          roles: [{ id: role.id, key: role.key, name: role.name }],
        };
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) {
        throw new ConflictException('User is already a project member');
      }
      throw error;
    }
  }

  async updateMemberRole(
    projectId: string,
    actorId: string,
    targetUserId: string,
    dto: UpdateProjectMemberRoleDto,
  ) {
    const project = await this.findOne(projectId);
    await this.assertProjectRoleAssignable(
      actorId,
      project.workspaceId,
      dto.roleKey,
    );

    return this.prisma.$transaction(async (tx) => {
      await this.assertWorkspaceMembership(
        tx,
        targetUserId,
        project.workspaceId,
      );
      const member = await tx.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: targetUserId } },
      });
      if (!member) throw new NotFoundException('Project member not found');
      const role = await this.findProjectRole(tx, dto.roleKey);
      await tx.projectRoleAssignment.deleteMany({
        where: { projectId, userId: targetUserId },
      });
      await tx.projectRoleAssignment.create({
        data: { projectId, userId: targetUserId, roleId: role.id },
      });
      return {
        userId: targetUserId,
        role: { id: role.id, key: role.key, name: role.name },
      };
    });
  }

  async removeMember(projectId: string, targetUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const member = await tx.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: targetUserId } },
      });
      if (!member) throw new NotFoundException('Project member not found');
      await tx.projectRoleAssignment.deleteMany({
        where: { projectId, userId: targetUserId },
      });
      await tx.projectMember.delete({
        where: { projectId_userId: { projectId, userId: targetUserId } },
      });
      return { removed: true, userId: targetUserId };
    });
  }

  async listComponents(projectId: string) {
    return this.prisma.projectComponent.findMany({
      where: { projectId },
      orderBy: { name: 'asc' },
    });
  }

  async getComponent(projectId: string, componentId: string) {
    const component = await this.prisma.projectComponent.findFirst({
      where: { id: componentId, projectId },
    });
    if (!component) throw new NotFoundException('Project component not found');
    return component;
  }

  async createComponent(projectId: string, dto: CreateProjectComponentDto) {
    try {
      return await this.prisma.projectComponent.create({
        data: {
          ref: this.references.generate('component'),
          projectId,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
        },
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) {
        throw new ConflictException(
          'A component with this name already exists in the project',
        );
      }
      throw error;
    }
  }

  async updateComponent(
    projectId: string,
    componentId: string,
    dto: UpdateProjectComponentDto,
  ) {
    await this.getComponent(projectId, componentId);
    try {
      return await this.prisma.projectComponent.update({
        where: { id: componentId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
        },
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) {
        throw new ConflictException(
          'A component with this name already exists in the project',
        );
      }
      throw error;
    }
  }

  async deleteComponent(projectId: string, componentId: string) {
    const result = await this.prisma.projectComponent.deleteMany({
      where: { id: componentId, projectId },
    });
    if (result.count === 0)
      throw new NotFoundException('Project component not found');
    return { deleted: true, componentId };
  }

  async listVersions(projectId: string) {
    return this.prisma.projectVersion.findMany({
      where: { projectId },
      orderBy: [{ releaseDate: 'asc' }, { name: 'asc' }],
    });
  }

  async getVersion(projectId: string, versionId: string) {
    const version = await this.prisma.projectVersion.findFirst({
      where: { id: versionId, projectId },
    });
    if (!version) throw new NotFoundException('Project version not found');
    return version;
  }

  async createVersion(projectId: string, dto: CreateProjectVersionDto) {
    try {
      return await this.prisma.projectVersion.create({
        data: {
          ref: this.references.generate('version'),
          projectId,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
          releaseDate: dto.releaseDate ? new Date(dto.releaseDate) : null,
        },
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) {
        throw new ConflictException(
          'A version with this name already exists in the project',
        );
      }
      throw error;
    }
  }

  async updateVersion(
    projectId: string,
    versionId: string,
    dto: UpdateProjectVersionDto,
  ) {
    await this.getVersion(projectId, versionId);
    try {
      return await this.prisma.projectVersion.update({
        where: { id: versionId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.releaseDate !== undefined
            ? {
                releaseDate: dto.releaseDate ? new Date(dto.releaseDate) : null,
              }
            : {}),
        },
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) {
        throw new ConflictException(
          'A version with this name already exists in the project',
        );
      }
      throw error;
    }
  }

  async releaseVersion(projectId: string, versionId: string) {
    const version = await this.getVersion(projectId, versionId);
    return this.prisma.projectVersion.update({
      where: { id: version.id },
      data: {
        isReleased: true,
        releaseDate: version.releaseDate ?? new Date(),
      },
    });
  }

  private async assertWorkflowSchemeInWorkspace(
    workspaceId: string,
    workflowSchemeId?: string | null,
  ) {
    if (!workflowSchemeId) return;
    const scheme = await this.prisma.workflowScheme.findFirst({
      where: { id: workflowSchemeId, workspaceId },
      select: { id: true },
    });
    if (!scheme) {
      throw new BadRequestException(
        'Workflow scheme must belong to the project workspace',
      );
    }
  }

  private validateDateRange(
    startDate?: string | Date | null,
    dueDate?: string | Date | null,
  ) {
    if (
      startDate &&
      dueDate &&
      new Date(startDate).getTime() > new Date(dueDate).getTime()
    ) {
      throw new BadRequestException('dueDate must be on or after startDate');
    }
  }

  private async assertWorkspaceMembership(
    tx: Prisma.TransactionClient,
    userId: string,
    workspaceId: string,
  ) {
    const [workspaceMember, project] = await Promise.all([
      tx.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId } },
        select: { status: true },
      }),
      tx.workspace.findUnique({
        where: { id: workspaceId },
        select: { organizationId: true },
      }),
    ]);
    if (
      !project ||
      !workspaceMember ||
      workspaceMember.status !== MembershipStatus.ACTIVE
    ) {
      throw new BadRequestException(
        'User must be an active member of the project workspace',
      );
    }
    const orgMember = await tx.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: project.organizationId,
          userId,
        },
      },
      select: { status: true },
    });
    if (!orgMember || orgMember.status !== MembershipStatus.ACTIVE) {
      throw new BadRequestException(
        'User must be an active member of the parent organization',
      );
    }
  }

  private async assertProjectRoleAssignable(
    actorId: string,
    workspaceId: string,
    roleKey: string,
  ) {
    if (roleKey !== PROJECT_LEAD_ROLE) return;
    const allowed = await this.authzService.hasPermissions(
      actorId,
      [PERMISSIONS.WORKSPACE_ASSIGN_ROLES],
      { workspaceId },
    );
    if (!allowed) {
      throw new ForbiddenException(
        'Only a workspace role manager can assign project leads',
      );
    }
  }

  private async findProjectRole(tx: Prisma.TransactionClient, roleKey: string) {
    const role = await tx.role.findUnique({ where: { key: roleKey } });
    if (!role || role.scope !== RoleScope.PROJECT) {
      throw new BadRequestException(`Invalid project role "${roleKey}"`);
    }
    return role;
  }

  private isUniqueConflict(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }

  private async lockProject(tx: Prisma.TransactionClient, projectId: string) {
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM projects WHERE id = ${projectId}::uuid FOR UPDATE`,
    );
  }
}
