import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { ReferenceService } from './reference.service.js';

describe('ReferenceService', () => {
  it('scopes workspace lookup to the supplied organization', async () => {
    const findFirst = vi.fn().mockResolvedValue({ id: 'workspace-id' });
    const prisma = { workspace: { findFirst } } as unknown as PrismaService;
    const references = new ReferenceService(prisma);

    await expect(references.findWorkspaceByRef(`ws_${'a'.repeat(32)}`, 'organization-id'))
      .resolves.toEqual({ id: 'workspace-id' });
    expect(findFirst).toHaveBeenCalledWith({
      where: { ref: `ws_${'a'.repeat(32)}`, organizationId: 'organization-id' },
    });
  });

  it('returns Not Found for malformed refs without querying the database', async () => {
    const findUnique = vi.fn();
    const prisma = { organization: { findUnique } } as unknown as PrismaService;
    const references = new ReferenceService(prisma);

    await expect(references.findOrganizationByRef('prj_not-an-org'))
      .rejects.toBeInstanceOf(NotFoundException);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('returns Not Found when a child reference belongs to another project', async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const prisma = { projectComponent: { findFirst } } as unknown as PrismaService;
    const references = new ReferenceService(prisma);

    await expect(references.findComponentByRef(`cmp_${'b'.repeat(32)}`, 'project-a'))
      .rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst).toHaveBeenCalledWith({
      where: { ref: `cmp_${'b'.repeat(32)}`, projectId: 'project-a' },
    });
  });
});
