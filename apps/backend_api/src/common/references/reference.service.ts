import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { REFERENCE_PREFIXES, type ReferenceKind } from './reference.constants.js';
import { generateReference } from './reference.generator.js';

@Injectable()
export class ReferenceService {
  constructor(private readonly prisma: PrismaService) {}

  generate(kind: ReferenceKind) { return generateReference(kind); }

  async findOrganizationByRef(ref: string) {
    const row = await this.prisma.organization.findUnique({ where: { ref: this.validate(ref, 'organization') } });
    if (!row) throw new NotFoundException('Organization not found');
    return row;
  }

  async findWorkspaceByRef(ref: string, organizationId: string) {
    const row = await this.prisma.workspace.findFirst({ where: { ref: this.validate(ref, 'workspace'), organizationId } });
    if (!row) throw new NotFoundException('Workspace not found');
    return row;
  }

  async findProjectByRef(ref: string, workspaceId: string) {
    const row = await this.prisma.project.findFirst({ where: { ref: this.validate(ref, 'project'), workspaceId } });
    if (!row) throw new NotFoundException('Project not found');
    return row;
  }

  async findTeamByRef(ref: string, workspaceId: string) {
    const row = await this.prisma.team.findFirst({ where: { ref: this.validate(ref, 'team'), workspaceId } });
    if (!row) throw new NotFoundException('Team not found');
    return row;
  }

  async findComponentByRef(ref: string, projectId: string) {
    const row = await this.prisma.projectComponent.findFirst({ where: { ref: this.validate(ref, 'component'), projectId } });
    if (!row) throw new NotFoundException('Component not found');
    return row;
  }

  async findVersionByRef(ref: string, projectId: string) {
    const row = await this.prisma.projectVersion.findFirst({ where: { ref: this.validate(ref, 'version'), projectId } });
    if (!row) throw new NotFoundException('Version not found');
    return row;
  }

  private validate(ref: string, kind: ReferenceKind): string {
    const expected = REFERENCE_PREFIXES[kind];
    if (typeof ref !== 'string' || !ref.startsWith(expected) || !new RegExp(`^${expected}[0-9a-f]{32}$`).test(ref)) {
      throw new NotFoundException('Resource not found');
    }
    return ref;
  }
}
