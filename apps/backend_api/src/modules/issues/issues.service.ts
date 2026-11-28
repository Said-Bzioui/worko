import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CustomFieldType,
  IssuePriority,
  IssueType,
  MembershipStatus,
  Prisma,
  ProjectStatus,
} from '@said-bzioui/database';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuthzService } from '../authz/authz.service.js';
import { PERMISSIONS } from '../authz/rbac.constants.js';
import type { CreateIssueDto } from './dto/create-issue.dto.js';
import type { CreateIssueLinkDto } from './dto/create-issue-link.dto.js';
import type { CreateCustomFieldDto } from './dto/create-custom-field.dto.js';
import type { CreateLabelDto } from './dto/create-label.dto.js';
import type { IssueListQueryDto } from './dto/issue-list-query.dto.js';
import type { SetCustomFieldValueDto } from './dto/set-custom-field-value.dto.js';
import type { UpdateIssueDto } from './dto/update-issue.dto.js';
import type { UpdateCustomFieldDto } from './dto/update-custom-field.dto.js';
import type { UpdateLabelDto } from './dto/update-label.dto.js';

const ISSUE_INCLUDE = {
  project: { select: { id: true, key: true, name: true, workspaceId: true } },
  status: { select: { id: true, name: true, category: true, color: true } },
  parent: { select: { id: true, issueNumber: true, title: true, type: true } },
  reporter: { select: { id: true, name: true, image: true } },
  createdBy: { select: { id: true, name: true, image: true } },
  assignee: { select: { id: true, name: true, image: true } },
  labels: { include: { label: true } },
  customValues: { include: { field: { include: { options: true } } } },
} satisfies Prisma.IssueInclude;

const TYPE_LEVEL: Record<IssueType, number> = {
  [IssueType.INITIATIVE]: 0,
  [IssueType.EPIC]: 1,
  [IssueType.STORY]: 2,
  [IssueType.TASK]: 3,
  [IssueType.BUG]: 3,
  [IssueType.IMPROVEMENT]: 3,
  [IssueType.FEATURE]: 3,
  [IssueType.REQUEST]: 3,
  [IssueType.SUBTASK]: 4,
};

const MAX_HIERARCHY_DEPTH = 4;

@Injectable()
export class IssuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authzService: AuthzService,
  ) {}

  async create(projectId: string, actorId: string, dto: CreateIssueDto) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, workspaceId: true, workflowSchemeId: true, key: true, status: true },
    });
    if (!project) throw new NotFoundException('Project not found');
    if (project.status === ProjectStatus.ARCHIVED) throw new ConflictException('Cannot create issues in an archived project');
    if (!dto.title.trim()) throw new BadRequestException('Issue title cannot be empty');

    if (dto.assigneeId && !(await this.can(actorId, projectId, PERMISSIONS.ISSUE_ASSIGN))) {
      throw new ForbiddenException('issue:assign permission is required');
    }
    if (dto.parentId && !(await this.can(actorId, projectId, PERMISSIONS.ISSUE_MANAGE_HIERARCHY))) {
      throw new ForbiddenException('issue:manage_hierarchy permission is required');
    }
    if (dto.storyPoints !== undefined && dto.storyPoints !== null && (!Number.isFinite(dto.storyPoints) || dto.storyPoints < 0)) {
      throw new BadRequestException('storyPoints must be a non-negative number');
    }
    this.validateDateRange(dto.startDate, dto.dueDate);

    return this.prisma.$transaction(async (tx) => {
      await this.lockProject(tx, projectId);
      if (dto.parentId) await this.assertParentType(tx, projectId, dto.parentId, dto.type);
      const lockedProject = await tx.project.findUniqueOrThrow({ where: { id: projectId }, select: { key: true, status: true, workspaceId: true, workflowSchemeId: true } });
      if (lockedProject.status === ProjectStatus.ARCHIVED) throw new ConflictException('Cannot create issues in an archived project');
      if (dto.assigneeId) await this.assertWorkspaceUser(lockedProject.workspaceId, dto.assigneeId, tx);
      const status = await this.resolveInitialStatus(tx, lockedProject, dto.type, dto.statusId);
      const customValues = await this.validateRequiredAndProvidedFields(
        tx,
        projectId,
        dto.customFieldValues ?? [],
      );
      // Atomic row update serializes number allocation for this project.
      const counter = await tx.project.update({
        where: { id: projectId },
        data: { nextIssueNumber: { increment: 1 } },
        select: { nextIssueNumber: true },
      });
      const issueNumber = counter.nextIssueNumber - 1;
      const issue = await tx.issue.create({
        data: {
          workspace: { connect: { id: project.workspaceId } },
          project: { connect: { id_workspaceId: { id: projectId, workspaceId: project.workspaceId } } },
          issueNumber,
          title: dto.title.trim(),
          description: dto.description == null ? Prisma.DbNull : this.toJsonInput(dto.description),
          type: dto.type,
          priority: dto.priority ?? IssuePriority.MEDIUM,
          status: { connect: { id_workspaceId: { id: status.id, workspaceId: project.workspaceId } } },
          createdBy: { connect: { id: actorId } },
          reporter: { connect: { id: actorId } },
          ...(dto.assigneeId ? { assignee: { connect: { id: dto.assigneeId } } } : {}),
          ...(dto.parentId ? { parent: { connect: { id: dto.parentId } } } : {}),
          storyPoints: dto.storyPoints ?? null,
          startDate: dto.startDate ? new Date(dto.startDate) : null,
          dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        },
        include: ISSUE_INCLUDE,
      });
      await this.writeChange(tx, issue.id, actorId, project.workspaceId, 'created', null, {
        issueNumber,
        key: `${lockedProject.key}-${issueNumber}`,
        title: issue.title,
        type: issue.type,
      });
      for (const item of customValues) {
        await this.setCustomValueInTx(tx, issue.id, item.fieldId, item.value, actorId, projectId, project.workspaceId);
      }
      const finalIssue = await tx.issue.findUniqueOrThrow({ where: { id: issue.id }, include: ISSUE_INCLUDE });
      return this.withKey(finalIssue);
    });
  }

  async list(projectId: string, query: IssueListQueryDto) {
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.IssueWhereInput = {
      projectId,
      deletedAt: null,
      ...(query.type ? { type: query.type } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.statusId ? { statusId: query.statusId } : {}),
      ...(query.assigneeId ? { assigneeId: query.assigneeId } : {}),
      ...(query.parentId ? { parentId: query.parentId } : {}),
      ...(query.search
        ? { OR: [
            { title: { contains: query.search.trim(), mode: 'insensitive' } },
          ] }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.issue.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ position: 'asc' }, { issueNumber: 'asc' }],
        include: ISSUE_INCLUDE,
      }),
      this.prisma.issue.count({ where }),
    ]);
    return {
      items: items.map((issue) => this.withKey(issue)),
      meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
    };
  }

  async findOne(issueId: string, includeDeleted = false) {
    const issue = await this.prisma.issue.findFirst({
      where: { id: issueId, ...(includeDeleted ? {} : { deletedAt: null }) },
      include: ISSUE_INCLUDE,
    });
    if (!issue) throw new NotFoundException('Issue not found');
    return this.withKey(issue);
  }

  async update(issueId: string, actorId: string, dto: UpdateIssueDto) {
    const before = await this.findIssueBase(issueId);
    if (dto.assigneeId !== undefined && !(await this.can(actorId, before.projectId, PERMISSIONS.ISSUE_ASSIGN))) {
      throw new ForbiddenException('issue:assign permission is required');
    }
    if (dto.reporterId !== undefined && !(await this.can(actorId, before.projectId, PERMISSIONS.ISSUE_CHANGE_REPORTER))) {
      throw new ForbiddenException('issue:change_reporter permission is required');
    }
    if (dto.type !== undefined && !(await this.can(actorId, before.projectId, PERMISSIONS.ISSUE_CHANGE_TYPE))) {
      throw new ForbiddenException('issue:change_type permission is required');
    }
    const startDate = dto.startDate === undefined ? before.startDate : dto.startDate ? new Date(dto.startDate) : null;
    const dueDate = dto.dueDate === undefined ? before.dueDate : dto.dueDate ? new Date(dto.dueDate) : null;
    this.validateDateRange(startDate, dueDate);
    if (dto.storyPoints !== undefined && dto.storyPoints !== null && (!Number.isFinite(dto.storyPoints) || dto.storyPoints < 0)) {
      throw new BadRequestException('storyPoints must be a non-negative number');
    }
    if (dto.title !== undefined && !dto.title.trim()) throw new BadRequestException('Issue title cannot be empty');

    return this.prisma.$transaction(async (tx) => {
      if (dto.assigneeId) await this.assertWorkspaceUser(before.workspaceId, dto.assigneeId, tx);
      if (dto.reporterId) await this.assertWorkspaceUser(before.workspaceId, dto.reporterId, tx);
      if (dto.type !== undefined) {
        await this.lockProject(tx, before.projectId);
        await tx.$queryRaw(Prisma.sql`SELECT id FROM issues WHERE id = ${issueId}::uuid FOR UPDATE`);
        await this.assertTypeChange(tx, issueId, before.projectId, dto.type);
      }
      const current = await tx.issue.findFirst({ where: { id: issueId, deletedAt: null } });
      if (!current) throw new NotFoundException('Issue not found');
      const data: Prisma.IssueUpdateInput = {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description === null ? Prisma.DbNull : this.toJsonInput(dto.description) } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.resolution !== undefined ? { resolution: dto.resolution?.trim() || null } : {}),
        ...(dto.storyPoints !== undefined ? { storyPoints: dto.storyPoints } : {}),
        ...(dto.startDate !== undefined ? { startDate } : {}),
        ...(dto.dueDate !== undefined ? { dueDate } : {}),
        ...(dto.assigneeId !== undefined ? { assigneeId: dto.assigneeId || null } : {}),
        ...(dto.reporterId !== undefined ? { reporterId: dto.reporterId } : {}),
      };
      await tx.issue.update({ where: { id: issueId }, data });
      for (const [field, value] of Object.entries({
        title: dto.title,
        description: dto.description,
        type: dto.type,
        priority: dto.priority,
        resolution: dto.resolution,
        storyPoints: dto.storyPoints,
        startDate: dto.startDate,
        dueDate: dto.dueDate,
        assigneeId: dto.assigneeId,
        reporterId: dto.reporterId,
      })) {
        if (value !== undefined && !this.equal(current[field as keyof typeof current], value)) {
          await this.writeChange(tx, issueId, actorId, current.workspaceId, field, current[field as keyof typeof current], value);
        }
      }
      const finalIssue = await tx.issue.findUniqueOrThrow({ where: { id: issueId }, include: ISSUE_INCLUDE });
      return this.withKey(finalIssue);
    });
  }

  async changeStatus(issueId: string, transitionId: string, actorId: string) {
    const issue = await this.findIssueBase(issueId);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT id FROM issues WHERE id = ${issueId}::uuid FOR UPDATE`);
      const currentIssue = await tx.issue.findUniqueOrThrow({ where: { id: issueId }, select: { statusId: true, workspaceId: true, projectId: true, type: true, deletedAt: true, status: { select: { workflowId: true } } } });
      if (currentIssue.deletedAt) throw new NotFoundException('Issue not found');
      const transition = await tx.workflowTransition.findUnique({
        where: { id: transitionId },
        include: { workflow: true, fromStatus: true, toStatus: true },
      });
      if (!transition || transition.fromStatusId !== currentIssue.statusId) {
        throw new BadRequestException('Transition is not valid for the current issue status');
      }
      const project = await tx.project.findUniqueOrThrow({ where: { id: currentIssue.projectId }, select: { workflowSchemeId: true } });
      const mapping = project.workflowSchemeId
        ? await tx.workflowSchemeMapping.findUnique({ where: { schemeId_issueType: { schemeId: project.workflowSchemeId, issueType: currentIssue.type } } })
        : null;
      if (transition.workflow.workspaceId !== currentIssue.workspaceId || (project.workflowSchemeId ? (!mapping || mapping.workflowId !== transition.workflowId) : currentIssue.status.workflowId !== transition.workflowId)) {
        throw new BadRequestException('Transition does not belong to the issue workflow');
      }
      await tx.issue.update({ where: { id: issueId }, data: { statusId: transition.toStatusId } });
      await tx.workflowTransitionLog.create({ data: { issueId, transitionId, actorId } });
      await this.writeChange(tx, issueId, actorId, issue.workspaceId, 'statusId', currentIssue.statusId, transition.toStatusId);
      const finalIssue = await tx.issue.findUniqueOrThrow({ where: { id: issueId }, include: ISSUE_INCLUDE });
      return this.withKey(finalIssue);
    });
  }

  async listTransitions(issueId: string) {
    const issue = await this.findIssueBase(issueId);
    const project = await this.prisma.project.findUniqueOrThrow({ where: { id: issue.projectId }, select: { workflowSchemeId: true } });
    const mapping = project.workflowSchemeId
      ? await this.prisma.workflowSchemeMapping.findUnique({ where: { schemeId_issueType: { schemeId: project.workflowSchemeId, issueType: issue.type } } })
      : null;
    if (project.workflowSchemeId && !mapping) return [];
    return this.prisma.workflowTransition.findMany({
      where: { fromStatusId: issue.statusId, workflowId: mapping?.workflowId ?? issue.status.workflowId },
      include: { toStatus: { select: { id: true, name: true, category: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async archive(issueId: string, actorId: string) {
    const issue = await this.findIssueBase(issueId);
    return this.prisma.$transaction(async (tx) => {
      await this.lockProject(tx, issue.projectId);
      const updated = await tx.issue.updateMany({ where: { id: issueId, deletedAt: null }, data: { deletedAt: new Date() } });
      if (!updated.count) throw new ConflictException('Issue is already deleted');
      await this.writeChange(tx, issueId, actorId, issue.workspaceId, 'deletedAt', null, new Date().toISOString());
      return { deleted: true, issueId };
    });
  }

  async restore(issueId: string, actorId: string) {
    const issue = await this.prisma.issue.findUnique({ where: { id: issueId } });
    if (!issue) throw new NotFoundException('Issue not found');
    return this.prisma.$transaction(async (tx) => {
      await this.lockProject(tx, issue.projectId);
      const current = await tx.issue.findUnique({ where: { id: issueId } });
      if (!current) throw new NotFoundException('Issue not found');
      if (!current.deletedAt) throw new ConflictException('Issue is not deleted');
      if (current.parentId) {
        const parent = await tx.issue.findFirst({ where: { id: current.parentId, projectId: current.projectId, deletedAt: null }, select: { id: true } });
        if (!parent) throw new ConflictException('Restore the parent issue before restoring this issue');
      }
      const updated = await tx.issue.updateMany({ where: { id: issueId, deletedAt: { not: null } }, data: { deletedAt: null } });
      if (!updated.count) throw new ConflictException('Issue is not deleted');
      await this.writeChange(tx, issueId, actorId, current.workspaceId, 'deletedAt', current.deletedAt, null);
      const restored = await tx.issue.findUniqueOrThrow({ where: { id: issueId }, include: ISSUE_INCLUDE });
      return this.withKey(restored);
    });
  }

  async setParent(issueId: string, parentId: string | null, actorId: string) {
    const issue = await this.findIssueBase(issueId);
    return this.prisma.$transaction(async (tx) => {
      await this.lockProject(tx, issue.projectId);
      const current = await tx.issue.findFirst({ where: { id: issueId, deletedAt: null }, select: { id: true, projectId: true, workspaceId: true, type: true, parentId: true } });
      if (!current) throw new NotFoundException('Issue not found');
      let parent: { id: string; type: IssueType } | null = null;
      if (parentId) {
        if (parentId === issueId) throw new BadRequestException('An issue cannot be its own parent');
        parent = await tx.issue.findFirst({ where: { id: parentId, projectId: current.projectId, deletedAt: null }, select: { id: true, type: true } });
        if (!parent) throw new BadRequestException('Parent issue must be active and belong to the same project');
        this.assertTypeLevels(parent.type, current.type);
        const cycle = await tx.$queryRaw<Array<{ cycle: boolean }>>`
          WITH RECURSIVE ancestors(id, parent_id, depth) AS (
            SELECT id, "parentId", 0 FROM issues WHERE id = ${parent.id}::uuid
            UNION ALL
            SELECT i.id, i."parentId", a.depth + 1 FROM issues i
            JOIN ancestors a ON i.id = a.parent_id WHERE a.depth < ${MAX_HIERARCHY_DEPTH}
          ) SELECT EXISTS(SELECT 1 FROM ancestors WHERE id = ${issueId}::uuid) AS cycle`;
        if (cycle[0]?.cycle) throw new BadRequestException('Parent assignment would create a circular hierarchy');
      }
      await tx.issue.update({ where: { id: issueId }, data: { parentId } });
      if (current.parentId !== parentId) await this.writeChange(tx, issueId, actorId, current.workspaceId, 'parentId', current.parentId, parentId);
      const finalIssue = await tx.issue.findUniqueOrThrow({ where: { id: issueId }, include: ISSUE_INCLUDE });
      return this.withKey(finalIssue);
    });
  }

  async children(issueId: string) {
    await this.findIssueBase(issueId);
    const rows = await this.prisma.issue.findMany({ where: { parentId: issueId, deletedAt: null }, orderBy: { issueNumber: 'asc' }, include: ISSUE_INCLUDE });
    return rows.map((row) => this.withKey(row));
  }

  async ancestors(issueId: string) {
    const issue = await this.findIssueBase(issueId);
    const result: Array<{ id: string; issueNumber: number; title: string; type: IssueType; parentId: string | null; projectId: string }> = [];
    let nextId = issue.parentId;
    const seen = new Set([issueId]);
    while (nextId && result.length < MAX_HIERARCHY_DEPTH) {
      if (seen.has(nextId)) throw new ConflictException('Circular hierarchy detected');
      seen.add(nextId);
      const parent = await this.prisma.issue.findFirst({ where: { id: nextId, projectId: issue.projectId, deletedAt: null }, select: { id: true, issueNumber: true, title: true, type: true, parentId: true, projectId: true } });
      if (!parent) break;
      result.push(parent);
      nextId = parent.parentId;
    }
    return result;
  }

  async descendants(issueId: string) {
    const issue = await this.findIssueBase(issueId);
    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>`
      WITH RECURSIVE descendants(id, depth) AS (
        SELECT id, 1 FROM issues WHERE "parentId" = ${issueId}::uuid AND "deletedAt" IS NULL
        UNION ALL
        SELECT i.id, d.depth + 1 FROM issues i JOIN descendants d ON i."parentId" = d.id
        WHERE i."deletedAt" IS NULL AND d.depth < ${MAX_HIERARCHY_DEPTH}
      ) SELECT id FROM descendants`;
    const ids = rows.map((row) => row.id);
    const found = await this.prisma.issue.findMany({ where: { id: { in: ids }, projectId: issue.projectId }, orderBy: [{ position: 'asc' }, { issueNumber: 'asc' }], include: ISSUE_INCLUDE });
    return found.map((item) => this.withKey(item));
  }

  async createLink(issueId: string, actorId: string, dto: CreateIssueLinkDto) {
    const source = await this.findIssueBase(issueId);
    if (issueId === dto.targetIssueId) throw new BadRequestException('An issue cannot link to itself');
    const target = await this.prisma.issue.findFirst({ where: { id: dto.targetIssueId, projectId: source.projectId, deletedAt: null }, select: { id: true } });
    if (!target) throw new BadRequestException('Target issue must be active and in the same project');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const link = await tx.issueLink.create({ data: { sourceIssueId: issueId, targetIssueId: target.id, linkType: dto.linkType }, include: { targetIssue: { select: { id: true, issueNumber: true, title: true, type: true } } } });
        await this.writeChange(tx, issueId, actorId, source.workspaceId, 'link', null, { targetIssueId: target.id, linkType: dto.linkType });
        return link;
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) throw new ConflictException('This issue relationship already exists');
      throw error;
    }
  }

  async listLinks(issueId: string) {
    await this.findIssueBase(issueId);
    const [outgoing, incoming] = await Promise.all([
      this.prisma.issueLink.findMany({ where: { sourceIssueId: issueId }, include: { targetIssue: { select: { id: true, issueNumber: true, title: true, type: true } } } }),
      this.prisma.issueLink.findMany({ where: { targetIssueId: issueId }, include: { sourceIssue: { select: { id: true, issueNumber: true, title: true, type: true } } } }),
    ]);
    return { outgoing, incoming };
  }

  async deleteLink(issueId: string, linkId: string, actorId: string) {
    const issue = await this.findIssueBase(issueId);
    return this.prisma.$transaction(async (tx) => {
      const link = await tx.issueLink.findFirst({ where: { id: linkId, OR: [{ sourceIssueId: issueId }, { targetIssueId: issueId }] } });
      if (!link) throw new NotFoundException('Issue link not found');
      await tx.issueLink.delete({ where: { id: linkId } });
      await this.writeChange(tx, issueId, actorId, issue.workspaceId, 'link', { sourceIssueId: link.sourceIssueId, targetIssueId: link.targetIssueId, linkType: link.linkType }, null);
      return { deleted: true, linkId };
    });
  }

  async listLabels(projectId: string) {
    const project = await this.projectContext(projectId);
    return this.prisma.label.findMany({ where: { workspaceId: project.workspaceId }, orderBy: { name: 'asc' } });
  }

  async createLabel(projectId: string, actorId: string, dto: CreateLabelDto) {
    const project = await this.projectContext(projectId);
    if (!dto.name.trim()) throw new BadRequestException('Label name cannot be empty');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const label = await tx.label.create({ data: { workspaceId: project.workspaceId, name: dto.name.trim(), color: dto.color ?? null } });
        await tx.activity.create({ data: { workspaceId: project.workspaceId, actorId, entityType: 'LABEL', entityId: label.id, action: 'label.created', metadata: { name: label.name } } });
        return label;
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) throw new ConflictException('A label with this name already exists in this workspace');
      throw error;
    }
  }

  async updateLabel(projectId: string, labelId: string, actorId: string, dto: UpdateLabelDto) {
    const project = await this.projectContext(projectId);
    if (dto.name !== undefined && !dto.name.trim()) throw new BadRequestException('Label name cannot be empty');
    const label = await this.prisma.label.findFirst({ where: { id: labelId, workspaceId: project.workspaceId } });
    if (!label) throw new NotFoundException('Label not found');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.label.update({ where: { id: labelId }, data: { ...(dto.name !== undefined ? { name: dto.name.trim() } : {}), ...(dto.color !== undefined ? { color: dto.color } : {}) } });
        await tx.activity.create({ data: { workspaceId: project.workspaceId, actorId, entityType: 'LABEL', entityId: labelId, action: 'label.updated', metadata: { before: { name: label.name, color: label.color }, after: { name: updated.name, color: updated.color } } } });
        return updated;
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) throw new ConflictException('A label with this name already exists in this workspace');
      throw error;
    }
  }

  async deleteLabel(projectId: string, labelId: string, actorId: string) {
    const project = await this.projectContext(projectId);
    return this.prisma.$transaction(async (tx) => {
      const label = await tx.label.findFirst({ where: { id: labelId, workspaceId: project.workspaceId } });
      if (!label) throw new NotFoundException('Label not found');
      const usages = await tx.issueLabel.findMany({ where: { labelId }, select: { issueId: true } });
      for (const usage of usages) await this.writeChange(tx, usage.issueId, actorId, project.workspaceId, 'label', label.name, null);
      await tx.label.delete({ where: { id: labelId } });
      await tx.activity.create({ data: { workspaceId: project.workspaceId, actorId, entityType: 'LABEL', entityId: labelId, action: 'label.deleted', metadata: { name: label.name } } });
      return { deleted: true, labelId };
    });
  }

  async addLabel(issueId: string, labelId: string, actorId: string) {
    const issue = await this.findIssueBase(issueId);
    const label = await this.prisma.label.findFirst({ where: { id: labelId, workspaceId: issue.workspaceId }, select: { id: true, name: true } });
    if (!label) throw new BadRequestException('Label must belong to the issue workspace');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const result = await tx.issueLabel.create({ data: { issueId, labelId }, include: { label: true } });
        await this.writeChange(tx, issueId, actorId, issue.workspaceId, 'label', null, label.name);
        return result;
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) throw new ConflictException('Label is already assigned to this issue');
      throw error;
    }
  }

  async removeLabel(issueId: string, labelId: string, actorId: string) {
    const issue = await this.findIssueBase(issueId);
    return this.prisma.$transaction(async (tx) => {
      const label = await tx.label.findFirst({ where: { id: labelId, workspaceId: issue.workspaceId }, select: { name: true } });
      if (!label) throw new NotFoundException('Label not found');
      const result = await tx.issueLabel.deleteMany({ where: { issueId, labelId } });
      if (!result.count) throw new NotFoundException('Issue label not found');
      await this.writeChange(tx, issueId, actorId, issue.workspaceId, 'label', label.name, null);
      return { removed: true, labelId };
    });
  }

  async watch(issueId: string, userId: string) {
    const issue = await this.findIssueBase(issueId);
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.issueWatcher.createMany({ data: [{ issueId, userId }], skipDuplicates: true });
      if (result.count) await this.writeChange(tx, issueId, userId, issue.workspaceId, 'watcher', null, userId);
    });
    return { watching: true };
  }

  async unwatch(issueId: string, userId: string) {
    const issue = await this.findIssueBase(issueId);
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.issueWatcher.deleteMany({ where: { issueId, userId } });
      if (result.count) await this.writeChange(tx, issueId, userId, issue.workspaceId, 'watcher', userId, null);
    });
    return { watching: false };
  }

  async watchers(issueId: string) {
    const issue = await this.findIssueBase(issueId);
    const rows = await this.prisma.issueWatcher.findMany({ where: { issueId }, include: { user: { select: { id: true, name: true, image: true } } }, orderBy: { createdAt: 'asc' } });
    const [workspaceMembers, workspace] = await Promise.all([
      this.prisma.workspaceMember.findMany({ where: { workspaceId: issue.workspaceId, status: MembershipStatus.ACTIVE }, select: { userId: true } }),
      this.prisma.workspace.findUniqueOrThrow({ where: { id: issue.workspaceId }, select: { organizationId: true } }),
    ]);
    const activeWorkspaceUsers = new Set(workspaceMembers.map((member) => member.userId));
    const activeOrgMembers = await this.prisma.organizationMember.findMany({ where: { organizationId: workspace.organizationId, status: MembershipStatus.ACTIVE, userId: { in: [...activeWorkspaceUsers] } }, select: { userId: true } });
    const allowed = new Set(activeOrgMembers.map((member) => member.userId));
    return rows.filter((row) => allowed.has(row.userId));
  }

  async isWatching(issueId: string, userId: string) {
    await this.findIssueBase(issueId);
    const watcher = await this.prisma.issueWatcher.findUnique({ where: { issueId_userId: { issueId, userId } }, select: { id: true } });
    return { watching: Boolean(watcher) };
  }

  async listCustomFields(projectId: string) {
    return this.prisma.projectCustomField.findMany({ where: { projectId, field: { archivedAt: null } }, include: { field: { include: { options: { orderBy: { position: 'asc' } } } } }, orderBy: { field: { name: 'asc' } } });
  }

  async createCustomField(projectId: string, actorId: string, dto: CreateCustomFieldDto) {
    const project = await this.projectContext(projectId);
    if (!dto.name.trim() || !dto.fieldKey.trim()) throw new BadRequestException('Custom field name and key are required');
    this.assertOptions(dto.type, dto.options);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockProject(tx, projectId);
        const field = await tx.customField.create({ data: { workspaceId: project.workspaceId, name: dto.name.trim(), fieldKey: dto.fieldKey.trim(), type: dto.type, description: dto.description?.trim() || null, options: { create: (dto.options ?? []).map((option, position) => ({ value: option.value.trim(), label: option.label.trim(), position: option.position ?? position })) } } });
        await tx.projectCustomField.create({ data: { projectId, fieldId: field.id, isRequired: dto.isRequired ?? false } });
        const result = await tx.customField.findUniqueOrThrow({ where: { id: field.id }, include: { options: { orderBy: { position: 'asc' } }, projects: true } });
        await tx.activity.create({ data: { workspaceId: project.workspaceId, actorId, entityType: 'CUSTOM_FIELD', entityId: field.id, action: 'custom_field.created', metadata: { projectId, fieldKey: field.fieldKey, type: field.type, isRequired: dto.isRequired ?? false } } });
        return result;
      });
    } catch (error) {
      if (this.isUniqueConflict(error)) throw new ConflictException('Field key or option already exists');
      throw error;
    }
  }

  async updateCustomField(projectId: string, fieldId: string, actorId: string, dto: UpdateCustomFieldDto) {
    await this.assertProjectField(projectId, fieldId);
    const normalizedOptions = dto.options?.map((option) => ({ value: option.value.trim(), label: option.label.trim(), position: option.position }));
    const project = await this.projectContext(projectId);
    return this.prisma.$transaction(async (tx) => {
      await this.lockProject(tx, projectId);
      const field = await tx.customField.findFirst({ where: { id: fieldId, workspaceId: project.workspaceId, archivedAt: null }, include: { options: true } });
      if (!field) throw new NotFoundException('Custom field not found');
      const projectField = await tx.projectCustomField.findUnique({ where: { projectId_fieldId: { projectId, fieldId } } });
      if (!projectField) throw new NotFoundException('Project custom field not found');
      this.assertOptions(field.type, normalizedOptions);
      if (dto.isRequired === true) {
        const issueCount = await tx.issue.count({ where: { projectId, deletedAt: null } });
        const valueCount = await tx.issueCustomFieldValue.count({ where: { fieldId, issue: { projectId, deletedAt: null } } });
        if (valueCount < issueCount) throw new ConflictException('Cannot make this field required while active issues have no value');
      }
      if (normalizedOptions) {
        const incomingValues = new Set(normalizedOptions.map((option) => option.value));
        const removed = field.options.filter((option) => !incomingValues.has(option.value)).map((option) => option.value);
        if (removed.length) {
          const values = await tx.issueCustomFieldValue.findMany({ where: { fieldId }, select: { textValue: true, jsonValue: true } });
          const inUse = values.some((item) => removed.includes(item.textValue ?? '') || (Array.isArray(item.jsonValue) && item.jsonValue.some((value) => typeof value === 'string' && removed.includes(value))));
          if (inUse) throw new ConflictException('Cannot remove an option that is used by an issue');
        }
      }
      const updated = await tx.customField.update({ where: { id: fieldId }, data: { ...(dto.name !== undefined ? { name: dto.name.trim() } : {}), ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}) } });
      if (normalizedOptions) {
        const keep = normalizedOptions.map((option) => option.value);
        await tx.customFieldOption.deleteMany({ where: { fieldId, value: { notIn: keep } } });
        for (const [position, option] of normalizedOptions.entries()) {
          await tx.customFieldOption.upsert({ where: { fieldId_value: { fieldId, value: option.value } }, create: { fieldId, value: option.value.trim(), label: option.label.trim(), position: option.position ?? position }, update: { label: option.label.trim(), position: option.position ?? position } });
        }
      }
      if (dto.isRequired !== undefined) await tx.projectCustomField.update({ where: { projectId_fieldId: { projectId, fieldId } }, data: { isRequired: dto.isRequired } });
      const result = await tx.customField.findUniqueOrThrow({ where: { id: updated.id }, include: { options: { orderBy: { position: 'asc' } }, projects: { where: { projectId } } } });
      await tx.activity.create({ data: { workspaceId: project.workspaceId, actorId, entityType: 'CUSTOM_FIELD', entityId: fieldId, action: 'custom_field.updated', metadata: { before: { name: field.name, description: field.description, isRequired: projectField.isRequired, options: field.options }, after: { name: result.name, description: result.description, isRequired: dto.isRequired ?? projectField.isRequired, options: result.options } } } });
      return result;
    });
  }

  async archiveCustomField(projectId: string, fieldId: string, actorId: string) {
    const project = await this.projectContext(projectId);
    await this.assertProjectField(projectId, fieldId);
    return this.prisma.$transaction(async (tx) => {
      const mappings = await tx.projectCustomField.findMany({ where: { fieldId }, select: { projectId: true }, orderBy: { projectId: 'asc' } });
      for (const mapping of mappings) await this.lockProject(tx, mapping.projectId);
      const currentField = await tx.customField.findFirst({ where: { id: fieldId, workspaceId: project.workspaceId, archivedAt: null }, select: { fieldKey: true } });
      if (!currentField) throw new NotFoundException('Custom field not found');
      await tx.projectCustomField.deleteMany({ where: { fieldId } });
      const field = await tx.customField.update({ where: { id: fieldId }, data: { archivedAt: new Date() } });
      await tx.activity.create({ data: { workspaceId: project.workspaceId, actorId, entityType: 'CUSTOM_FIELD', entityId: fieldId, action: 'custom_field.archived', metadata: { fieldKey: field.fieldKey } } });
      return field;
    });
  }

  async getCustomField(projectId: string, fieldId: string) {
    await this.assertProjectField(projectId, fieldId);
    return this.prisma.customField.findUniqueOrThrow({
      where: { id: fieldId },
      include: { options: { orderBy: { position: 'asc' } }, projects: { where: { projectId } } },
    });
  }

  async setCustomFieldValue(issueId: string, fieldId: string, actorId: string, dto: SetCustomFieldValueDto) {
    const issue = await this.findIssueBase(issueId);
    return this.prisma.$transaction(async (tx) => {
      await this.lockProject(tx, issue.projectId);
      return this.setCustomValueInTx(tx, issueId, fieldId, dto.value, actorId, issue.projectId, issue.workspaceId);
    });
  }

  async clearCustomFieldValue(issueId: string, fieldId: string, actorId: string) {
    const issue = await this.findIssueBase(issueId);
    return this.prisma.$transaction(async (tx) => {
      await this.lockProject(tx, issue.projectId);
      const activeIssue = await tx.issue.findFirst({ where: { id: issueId, projectId: issue.projectId, deletedAt: null }, select: { id: true } });
      if (!activeIssue) throw new NotFoundException('Issue not found');
      const field = await this.findEnabledField(tx, issue.projectId, issue.workspaceId, fieldId);
      const projectField = await tx.projectCustomField.findUnique({ where: { projectId_fieldId: { projectId: issue.projectId, fieldId } } });
      const existing = await tx.issueCustomFieldValue.findUnique({ where: { issueId_fieldId: { issueId, fieldId } } });
      if (projectField?.isRequired) throw new BadRequestException('Required custom fields cannot be cleared');
      if (!existing) return { cleared: false };
      await tx.issueCustomFieldValue.delete({ where: { issueId_fieldId: { issueId, fieldId } } });
      await this.writeChange(tx, issueId, actorId, issue.workspaceId, `customField:${field.fieldKey}`, existing, null);
      return { cleared: true };
    });
  }

  async issueCustomFields(issueId: string) {
    const issue = await this.findOne(issueId);
    return issue.customValues;
  }

  async history(issueId: string) {
    const issue = await this.prisma.issue.findUnique({ where: { id: issueId }, select: { id: true } });
    if (!issue) throw new NotFoundException('Issue not found');
    return this.prisma.issueHistory.findMany({ where: { issueId }, include: { actor: { select: { id: true, name: true, image: true } } }, orderBy: { createdAt: 'desc' } });
  }

  private async setCustomValueInTx(tx: Prisma.TransactionClient, issueId: string, fieldId: string, value: unknown, actorId: string, projectId: string, workspaceId: string) {
    const activeIssue = await tx.issue.findFirst({ where: { id: issueId, projectId, workspaceId, deletedAt: null }, select: { id: true } });
    if (!activeIssue) throw new NotFoundException('Issue not found');
    const field = await this.findEnabledField(tx, projectId, workspaceId, fieldId);
    const projectField = await tx.projectCustomField.findUnique({ where: { projectId_fieldId: { projectId, fieldId } } });
    if (!projectField) throw new BadRequestException('Custom field is not enabled for this project');
    if (projectField.isRequired && (value == null || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && value.length === 0))) {
      throw new BadRequestException('Required custom fields need a non-empty value');
    }
    const existing = await tx.issueCustomFieldValue.findUnique({ where: { issueId_fieldId: { issueId, fieldId } } });
    const mapped = await this.mapFieldValue(tx, field.type, fieldId, workspaceId, value, field.options);
    const saved = await tx.issueCustomFieldValue.upsert({
      where: { issueId_fieldId: { issueId, fieldId } },
      create: { issueId, fieldId, ...mapped },
      update: mapped,
    });
    await this.writeChange(tx, issueId, actorId, workspaceId, `customField:${field.fieldKey}`, existing, value);
    return saved;
  }

  private async validateRequiredAndProvidedFields(tx: Prisma.TransactionClient, projectId: string, provided: Array<{ fieldId: string; value: unknown }>) {
    if (new Set(provided.map((item) => item.fieldId)).size !== provided.length) throw new BadRequestException('A custom field can only be set once per issue');
    const required = await tx.projectCustomField.findMany({ where: { projectId, isRequired: true, field: { archivedAt: null } }, select: { fieldId: true, field: { select: { fieldKey: true } } } });
    const providedIds = new Set(provided.map((item) => item.fieldId));
    const missing = required.filter((item) => !providedIds.has(item.fieldId));
    if (missing.length) throw new BadRequestException(`Required custom fields missing: ${missing.map((item) => item.field.fieldKey).join(', ')}`);
    return provided;
  }

  private async mapFieldValue(tx: Prisma.TransactionClient, type: CustomFieldType, fieldId: string, workspaceId: string, value: unknown, options: Array<{ value: string }>) {
    const optionValues = new Set(options.map((option) => option.value));
    switch (type) {
      case CustomFieldType.TEXT:
      case CustomFieldType.USER:
      case CustomFieldType.URL:
      case CustomFieldType.SELECT:
        if (typeof value !== 'string') throw new BadRequestException(`${type} value must be a string`);
        if (type === CustomFieldType.SELECT && !optionValues.has(value)) throw new BadRequestException('Selected option does not belong to this custom field');
        if (type === CustomFieldType.URL) { try { new URL(value); } catch { throw new BadRequestException('URL custom field must be a valid URL'); } }
        if (type === CustomFieldType.USER) await this.assertWorkspaceUser(workspaceId, value, tx);
        return { textValue: value };
      case CustomFieldType.NUMBER:
        if (typeof value !== 'number' || !Number.isFinite(value)) throw new BadRequestException('NUMBER value must be finite');
        return { numberValue: new Prisma.Decimal(value) };
      case CustomFieldType.BOOLEAN:
        if (typeof value !== 'boolean') throw new BadRequestException('BOOLEAN value must be true or false');
        return { booleanValue: value };
      case CustomFieldType.DATE: {
        if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw new BadRequestException('DATE value must be a valid ISO date');
        return { dateValue: new Date(value) };
      }
      case CustomFieldType.MULTI_SELECT:
        if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || !optionValues.has(item))) throw new BadRequestException('MULTI_SELECT values must be options belonging to this field');
        return { jsonValue: value as Prisma.InputJsonValue };
      case CustomFieldType.JSON:
        return { jsonValue: this.toJsonInput(value) };
      default:
        throw new BadRequestException('Unsupported custom field type');
    }
  }

  private async findEnabledField(db: Prisma.TransactionClient | PrismaService, projectId: string, workspaceId: string, fieldId: string) {
    const field = await db.customField.findFirst({ where: { id: fieldId, workspaceId, archivedAt: null }, include: { options: true } });
    if (!field) throw new NotFoundException('Custom field not found');
    const assignment = await db.projectCustomField.findUnique({ where: { projectId_fieldId: { projectId, fieldId } } });
    if (!assignment) throw new BadRequestException('Custom field is not enabled for this project');
    return field;
  }

  private async assertProjectField(projectId: string, fieldId: string) {
    const project = await this.projectContext(projectId);
    const mapping = await this.prisma.projectCustomField.findFirst({ where: { projectId, fieldId, field: { workspaceId: project.workspaceId, archivedAt: null } }, select: { id: true } });
    if (!mapping) throw new NotFoundException('Project custom field not found');
  }

  private assertOptions(type: CustomFieldType, options?: Array<{ value: string; label?: string }>) {
    if ((type === CustomFieldType.SELECT || type === CustomFieldType.MULTI_SELECT) && (!options || options.length === 0)) throw new BadRequestException(`${type} fields require at least one option`);
    if (type !== CustomFieldType.SELECT && type !== CustomFieldType.MULTI_SELECT && options?.length) throw new BadRequestException('Only SELECT and MULTI_SELECT fields can define options');
    if (options?.some((option) => !option.value.trim() || !option.label?.trim())) throw new BadRequestException('Custom field option values and labels are required');
    if (options && new Set(options.map((option) => option.value.trim())).size !== options.length) throw new BadRequestException('Custom field option values must be unique');
  }

  private async resolveInitialStatus(tx: Prisma.TransactionClient, project: { workspaceId: string; workflowSchemeId: string | null }, type: IssueType, requestedStatusId?: string) {
    let workflowId: string | undefined;
    if (project.workflowSchemeId) {
      const mapping = await tx.workflowSchemeMapping.findUnique({ where: { schemeId_issueType: { schemeId: project.workflowSchemeId, issueType: type } } });
      if (!mapping) throw new BadRequestException(`No workflow configured for issue type ${type}`);
      workflowId = mapping.workflowId;
    } else {
      const workflow = await tx.workflow.findFirst({ where: { workspaceId: project.workspaceId, isDefault: true }, select: { id: true } });
      workflowId = workflow?.id;
    }
    if (!workflowId) throw new BadRequestException('Project has no workflow configured for this issue type');
    const status = requestedStatusId
      ? await tx.workflowStatus.findFirst({ where: { id: requestedStatusId, workflowId, workspaceId: project.workspaceId } })
      : await tx.workflowStatus.findFirst({ where: { workflowId, workspaceId: project.workspaceId }, orderBy: { position: 'asc' } });
    if (!status) throw new BadRequestException('Initial status must belong to the configured issue workflow');
    return status;
  }

  private async assertParentType(tx: Prisma.TransactionClient, projectId: string, parentId: string, childType: IssueType) {
    const parent = await tx.issue.findFirst({ where: { id: parentId, projectId, deletedAt: null }, select: { type: true } });
    if (!parent) throw new BadRequestException('Parent issue must belong to the same project');
    this.assertTypeLevels(parent.type, childType);
  }

  private assertTypeLevels(parentType: IssueType, childType: IssueType) {
    if (TYPE_LEVEL[childType] !== TYPE_LEVEL[parentType] + 1) throw new BadRequestException(`${childType} must be a child of the immediately higher hierarchy level`);
  }

  private async assertTypeChange(tx: Prisma.TransactionClient, issueId: string, projectId: string, nextType: IssueType) {
    const [parent, children] = await Promise.all([
      tx.issue.findFirst({ where: { id: issueId, parentId: { not: null } }, select: { parent: { select: { type: true } } } }),
      tx.issue.findMany({ where: { projectId, parentId: issueId, deletedAt: null }, select: { type: true } }),
    ]);
    if (parent?.parent) this.assertTypeLevels(parent.parent.type, nextType);
    for (const child of children) this.assertTypeLevels(nextType, child.type);
  }

  private async assertWorkspaceUser(workspaceId: string, userId: string, tx?: Prisma.TransactionClient) {
    const db = tx ?? this.prisma;
    const workspace = await db.workspace.findUnique({ where: { id: workspaceId }, select: { organizationId: true } });
    if (!workspace) throw new BadRequestException('Workspace does not exist');
    const [workspaceMember, organizationMember] = await Promise.all([
      db.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId } }, select: { status: true } }),
      db.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: workspace.organizationId, userId } }, select: { status: true } }),
    ]);
    if (workspaceMember?.status !== MembershipStatus.ACTIVE || organizationMember?.status !== MembershipStatus.ACTIVE) throw new BadRequestException('User must be an active member of the issue workspace and organization');
  }

  private async projectContext(projectId: string) {
    const project = await this.prisma.project.findUnique({ where: { id: projectId }, select: { id: true, workspaceId: true } });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  private async findIssueBase(issueId: string) {
    const issue = await this.prisma.issue.findFirst({ where: { id: issueId, deletedAt: null }, select: { id: true, projectId: true, workspaceId: true, issueNumber: true, parentId: true, type: true, statusId: true, status: { select: { workflowId: true } }, startDate: true, dueDate: true } });
    if (!issue) throw new NotFoundException('Issue not found');
    return issue;
  }

  private async can(userId: string, projectId: string, permission: (typeof PERMISSIONS)[keyof typeof PERMISSIONS]) {
    return this.authzService.hasPermissions(userId, [permission], { projectId });
  }

  private async writeChange(tx: Prisma.TransactionClient, issueId: string, actorId: string, workspaceId: string, field: string, oldValue: unknown, newValue: unknown) {
    await tx.issueHistory.create({ data: { issueId, actorId, field, oldValue: this.toJsonInput(oldValue), newValue: this.toJsonInput(newValue) } });
    await tx.activity.create({ data: { workspaceId, actorId, entityType: 'ISSUE', entityId: issueId, action: field === 'created' ? 'issue.created' : `issue.${field}`, metadata: { oldValue: this.toPlain(oldValue), newValue: this.toPlain(newValue) } } });
    await tx.issue.update({ where: { id: issueId }, data: { updatedAt: new Date() } });
  }

  private toJsonInput(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull {
    if (value === undefined || value === null) return Prisma.JsonNull;
    try {
      return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
    } catch {
      throw new BadRequestException('Value must be valid JSON');
    }
  }

  private toPlain(value: unknown): Prisma.InputJsonValue | null {
    if (value === undefined || value === null) return null;
    if (value instanceof Date) return value.toISOString();
    if (value instanceof Prisma.Decimal) return value.toString();
    try { return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue; } catch { throw new BadRequestException('History value must be JSON-serializable'); }
  }

  private equal(a: unknown, b: unknown) {
    return JSON.stringify(this.toPlain(a)) === JSON.stringify(this.toPlain(b));
  }

  private withKey<T extends { issueNumber: number; project: { key: string } }>(issue: T) {
    return { ...issue, key: `${issue.project.key}-${issue.issueNumber}` };
  }

  private validateDateRange(start?: Date | string | null, due?: Date | string | null) {
    if (start && due && new Date(start).getTime() > new Date(due).getTime()) throw new BadRequestException('dueDate must be on or after startDate');
  }

  private async lockProject(tx: Prisma.TransactionClient, projectId: string) {
    await tx.$queryRaw(Prisma.sql`SELECT id FROM projects WHERE id = ${projectId}::uuid FOR UPDATE`);
  }

  private isUniqueConflict(error: unknown) {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
  }
}
