import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../lib/better-auth/auth.types.js';
import { ReferenceService } from './reference.service.js';

@Injectable()
export class ReferenceResolutionGuard implements CanActivate {
  constructor(private readonly references: ReferenceService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const p = req.params as Record<string, string | undefined>;
    let organizationId: string | undefined;
    let workspaceId: string | undefined;
    let projectId: string | undefined;

    if (p['orgRef']) {
      const org = await this.references.findOrganizationByRef(p['orgRef']);
      organizationId = org.id;
      p['organizationId'] = org.id;
    }
    if (p['workspaceRef']) {
      if (!organizationId) throw new NotFoundException('Workspace not found');
      const workspace = await this.references.findWorkspaceByRef(p['workspaceRef'], organizationId);
      workspaceId = workspace.id;
      p['workspaceId'] = workspace.id;
    }
    if (p['projectRef']) {
      if (!workspaceId) throw new NotFoundException('Project not found');
      const project = await this.references.findProjectByRef(p['projectRef'], workspaceId);
      projectId = project.id;
      p['projectId'] = project.id;
    }
    if (p['teamRef']) {
      if (!workspaceId) throw new NotFoundException('Team not found');
      p['teamId'] = (await this.references.findTeamByRef(p['teamRef'], workspaceId)).id;
    }
    if (p['componentRef']) {
      if (!projectId) throw new NotFoundException('Component not found');
      p['componentId'] = (await this.references.findComponentByRef(p['componentRef'], projectId)).id;
    }
    if (p['versionRef']) {
      if (!projectId) throw new NotFoundException('Version not found');
      p['versionId'] = (await this.references.findVersionByRef(p['versionRef'], projectId)).id;
    }
    return true;
  }
}
