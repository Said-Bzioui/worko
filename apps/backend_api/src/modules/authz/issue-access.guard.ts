import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../../lib/better-auth/auth.types.js';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuthzService } from './authz.service.js';

@Injectable()
export class IssueAccessGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authzService: AuthzService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) throw new UnauthorizedException('Authentication required');

    const projectIdParam = request.params['projectId'];
    const issueKeyParam = request.params['issueKey'];
    if (typeof projectIdParam !== 'string' || typeof issueKeyParam !== 'string') {
      throw new NotFoundException('Issue not found');
    }
    const projectId = projectIdParam;
    const issueKey = issueKeyParam;

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, key: true },
    });
    if (!project || !issueKey.startsWith(`${project.key}-`)) {
      throw new NotFoundException('Issue not found');
    }
    const issueNumberText = issueKey.slice(project.key.length + 1);
    if (!/^[1-9]\d*$/.test(issueNumberText)) {
      throw new NotFoundException('Issue not found');
    }
    const issueNumber = Number(issueNumberText);
    if (!Number.isSafeInteger(issueNumber)) {
      throw new NotFoundException('Issue not found');
    }
    const issue = await this.prisma.issue.findFirst({
      where: { projectId: project.id, issueNumber },
      select: { id: true, projectId: true },
    });
    if (!issue) {
      throw new NotFoundException('Issue not found');
    }
    request.params['issueId'] = issue.id;

    const parentIssueKeyParam = request.params['parentIssueKey'];
    if (typeof parentIssueKeyParam === 'string') {
      const parentIssueKey = parentIssueKeyParam;
      const parentPrefix = `${project.key}-`;
      const parentNumberText = parentIssueKey.startsWith(parentPrefix)
        ? parentIssueKey.slice(parentPrefix.length)
        : '';
      const parentNumber = /^[1-9]\d*$/.test(parentNumberText)
        ? Number(parentNumberText)
        : Number.NaN;
      const parent = Number.isSafeInteger(parentNumber) && parentNumber > 0
        ? await this.prisma.issue.findFirst({
            where: { projectId: project.id, issueNumber: parentNumber },
            select: { id: true },
          })
        : null;
      if (!parent) throw new NotFoundException('Issue not found');
      request.params['parentId'] = parent.id;
    }

    let tenant: Awaited<ReturnType<AuthzService['assertProjectWorkspaceMember']>>;
    try {
      tenant = await this.authzService.assertProjectWorkspaceMember(request.user.id, issue.projectId);
    } catch (error) {
      if (error instanceof ForbiddenException) throw new NotFoundException('Issue not found');
      throw error;
    }
    request.tenantContext = { ...request.tenantContext, ...tenant };
    return true;
  }
}
