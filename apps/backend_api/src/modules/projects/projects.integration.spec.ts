import {
  ValidationPipe,
  VersioningType,
  type INestApplication,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MembershipStatus, ProjectStatus } from '@said-bzioui/database';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BetterAuthModule } from '../../lib/better-auth/better-auth.module.js';
import { BetterAuthService } from '../../lib/better-auth/better-auth.service.js';
import { PrismaModule } from '../../lib/prisma/prisma.module.js';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { TransformInterceptor } from '../../utils/transform.interceptor.js';
import { AuthzModule } from '../authz/authz.module.js';
import { ROLE_KEYS } from '../authz/rbac.constants.js';
import { ProjectsModule } from './projects.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { ReferenceModule } from '../../common/references/reference.module.js';

vi.setConfig({ testTimeout: 20000 });

describe('DB-05 Project Management (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const runId = Date.now().toString(36);
  const usersById = new Map<
    string,
    { id: string; email: string; name: string }
  >();
  const createdUserIds: string[] = [];
  const createdProjectIds: string[] = [];
  const workspaceIds: string[] = [];
  const organizationIds: string[] = [];

  let admin: { id: string; email: string; name: string };
  let workspaceMember: { id: string; email: string; name: string };
  let sameWorkspaceTarget: { id: string; email: string; name: string };
  let otherTenantUser: { id: string; email: string; name: string };
  let workspaceId: string;
  let otherWorkspaceId: string;
  let organizationRef: string;
  let otherOrganizationRef: string;
  let workspaceRef: string;
  let otherWorkspaceRef: string;

  const projectRoute = (project: { workspaceId: string; ref: string }) => {
    const isPrimary = project.workspaceId === workspaceId;
    const orgRef = isPrimary ? organizationRef : otherOrganizationRef;
    const wsRef = isPrimary ? workspaceRef : otherWorkspaceRef;
    return `/api/v1/orgs/${orgRef}/workspaces/${wsRef}/projects/${project.ref}`;
  };
  let projectId: string;
  let otherTeamRef: string;
  let otherSchemeId: string;

  const createUser = async (label: string) => {
    const user = await prisma.user.create({
      data: {
        id: randomUUID(),
        name: label,
        email: `${label.toLowerCase().replaceAll(' ', '-')}-${runId}@example.test`,
      },
      select: { id: true, email: true, name: true },
    });
    createdUserIds.push(user.id);
    usersById.set(user.id, user);
    return user;
  };

  const grantRole = async (
    scope: 'organization' | 'workspace',
    roleKey: string,
    scopeId: string,
    userId: string,
  ) => {
    const role = await prisma.role.findUniqueOrThrow({
      where: { key: roleKey },
    });
    if (scope === 'organization') {
      await prisma.organizationRoleAssignment.create({
        data: { organizationId: scopeId, userId, roleId: role.id },
      });
    } else {
      await prisma.workspaceRoleAssignment.create({
        data: { workspaceId: scopeId, userId, roleId: role.id },
      });
    }
  };

  beforeAll(async () => {
    const mockBetterAuthService = {
      auth: {
        api: {
          getSession: async ({ headers }: { headers: Headers }) => {
            const id = headers.get('x-test-user-id');
            const user = id ? usersById.get(id) : undefined;
            if (!user) return null;
            return {
              user: { ...user, image: null, emailVerified: true },
              session: {
                id: `session-${id}`,
                expiresAt: new Date(Date.now() + 3600000),
              },
            };
          },
        },
      },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        PrismaModule,
        ReferenceModule,
        BetterAuthModule,
        AuthzModule,
        ProjectsModule,
        WorkspacesModule,
      ],
    })
      .overrideProvider(BetterAuthService)
      .useValue(mockBetterAuthService)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
      prefix: 'v',
    });
    app.useGlobalInterceptors(new TransformInterceptor<unknown>());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    prisma = app.get(PrismaService);

    admin = await createUser('DB05 Admin');
    workspaceMember = await createUser('DB05 Member');
    sameWorkspaceTarget = await createUser('DB05 Target');
    otherTenantUser = await createUser('DB05 Other Tenant');

    const organization = await prisma.organization.create({
      data: { ref: `org_${randomUUID().replaceAll('-', '')}`, name: 'DB05 Organization', slug: `db05-org-${runId}` },
    });
    organizationIds.push(organization.id);
    organizationRef = organization.ref;
    const otherOrganization = await prisma.organization.create({
      data: {
        ref: `org_${randomUUID().replaceAll('-', '')}`,
        name: 'DB05 Other Organization',
        slug: `db05-other-org-${runId}`,
      },
    });
    organizationIds.push(otherOrganization.id);
    otherOrganizationRef = otherOrganization.ref;

    await prisma.organizationMember.createMany({
      data: [admin, workspaceMember, sameWorkspaceTarget].map((user) => ({
        organizationId: organization.id,
        userId: user.id,
        status: MembershipStatus.ACTIVE,
      })),
    });
    await prisma.organizationMember.create({
      data: {
        organizationId: otherOrganization.id,
        userId: otherTenantUser.id,
        status: MembershipStatus.ACTIVE,
      },
    });

    const workspace = await prisma.workspace.create({
      data: {
        ref: `ws_${randomUUID().replaceAll('-', '')}`,
        organizationId: organization.id,
        name: 'DB05 Workspace',
        slug: `db05-ws-${runId}`,
      },
    });
    workspaceId = workspace.id;
    workspaceRef = workspace.ref;
    workspaceIds.push(workspace.id);
    const otherWorkspace = await prisma.workspace.create({
      data: {
        ref: `ws_${randomUUID().replaceAll('-', '')}`,
        organizationId: otherOrganization.id,
        name: 'DB05 Other Workspace',
        slug: `db05-other-ws-${runId}`,
      },
    });
    otherWorkspaceId = otherWorkspace.id;
    otherWorkspaceRef = otherWorkspace.ref;
    workspaceIds.push(otherWorkspace.id);

    await prisma.workspaceMember.createMany({
      data: [admin, workspaceMember, sameWorkspaceTarget].map((user) => ({
        workspaceId,
        userId: user.id,
        status: MembershipStatus.ACTIVE,
      })),
    });
    await prisma.workspaceMember.create({
      data: {
        ref: `team_${randomUUID().replaceAll('-', '')}`,
        workspaceId: otherWorkspaceId,
        userId: otherTenantUser.id,
        status: MembershipStatus.ACTIVE,
      },
    });
    await grantRole('workspace', ROLE_KEYS.WS_MANAGER, workspaceId, admin.id);
    await grantRole(
      'workspace',
      ROLE_KEYS.WS_MEMBER,
      workspaceId,
      workspaceMember.id,
    );
    await grantRole(
      'workspace',
      ROLE_KEYS.WS_MEMBER,
      workspaceId,
      sameWorkspaceTarget.id,
    );
    await grantRole(
      'workspace',
      ROLE_KEYS.WS_MEMBER,
      otherWorkspaceId,
      otherTenantUser.id,
    );

    const team = await prisma.team.create({
      data: {
        ref: `team_${randomUUID().replaceAll('-', '')}`,
        workspaceId: otherWorkspaceId,
        name: 'Other Team',
        key: `OT${runId}`,
      },
    });
    otherTeamRef = team.ref;
    const scheme = await prisma.workflowScheme.create({
      data: { workspaceId: otherWorkspaceId, name: 'Other Scheme' },
    });
    otherSchemeId = scheme.id;
  }, 30000);

  afterAll(async () => {
    try {
      if (createdProjectIds.length) {
        await prisma.project.deleteMany({
          where: { id: { in: createdProjectIds } },
        });
      }
      if (workspaceIds.length) {
        await prisma.workspace.deleteMany({
          where: { id: { in: workspaceIds } },
        });
      }
      if (organizationIds.length) {
        await prisma.organization.deleteMany({
          where: { id: { in: organizationIds } },
        });
      }
      if (createdUserIds.length) {
        await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
    } finally {
      await app?.close();
    }
  }, 30000);

  const projectPayload = (key: string) => ({
    name: `Project ${key}`,
    key,
    description: 'DB-05 integration project',
  });

  const createProject = async (key: string) => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/orgs/${organizationRef}/workspaces/${workspaceRef}/projects`)
      .set('x-test-user-id', admin.id)
      .send(projectPayload(key))
      .expect(201);
    createdProjectIds.push(response.body.data.id);
    return response.body.data;
  };

  it('requires authentication and creates a project with a project lead', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/orgs/${organizationRef}/workspaces/${workspaceRef}/projects`)
      .expect(401);

    const project = await createProject(`DB${runId.slice(-4)}A`);
    projectId = project.id;
    expect(project.key).toMatch(/^DB[0-9A-Z]{4}A$/);

    const assignment = await prisma.projectRoleAssignment.findFirst({
      where: { projectId, userId: admin.id },
      include: { role: true },
    });
    expect(assignment?.role.key).toBe(ROLE_KEYS.PROJECT_LEAD);
  });

  it('rejects duplicate project keys and handles concurrent creation', async () => {
    const duplicateKey = `DU${runId.slice(-5)}`;
    await createProject(duplicateKey);
    await request(app.getHttpServer())
      .post(`/api/v1/orgs/${organizationRef}/workspaces/${workspaceRef}/projects`)
      .set('x-test-user-id', admin.id)
      .send(projectPayload(duplicateKey))
      .expect(409);

    const concurrentKey = `CO${runId.slice(-5)}`;
    const results = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/v1/orgs/${organizationRef}/workspaces/${workspaceRef}/projects`)
        .set('x-test-user-id', admin.id)
        .send(projectPayload(concurrentKey)),
      request(app.getHttpServer())
        .post(`/api/v1/orgs/${organizationRef}/workspaces/${workspaceRef}/projects`)
        .set('x-test-user-id', admin.id)
        .send(projectPayload(concurrentKey)),
    ]);
    expect(
      results
        .map((result) => result.status)
        .sort((left, right) => left - right),
    ).toEqual([201, 409]);
    const created = results.find((result) => result.status === 201);
    if (created) createdProjectIds.push(created.body.data.id);
  });

  it('lists projects with pagination and filters', async () => {
    await createProject(`LI${runId.slice(-5)}`);
    await createProject(`LS${runId.slice(-5)}`);
    const response = await request(app.getHttpServer())
      .get(
        `/api/v1/orgs/${organizationRef}/workspaces/${workspaceRef}/projects?page=1&limit=1&search=Project`,
      )
      .set('x-test-user-id', admin.id)
      .expect(200);
    expect(response.body.data.items).toHaveLength(1);
    expect(response.body.data.meta.limit).toBe(1);
    expect(response.body.data.meta.total).toBeGreaterThanOrEqual(2);
  });

  it('updates project details and restores the pre-archive status', async () => {
    const project = await createProject(`AR${runId.slice(-5)}`);
    const updated = await request(app.getHttpServer())
      .patch(`${projectRoute(project)}`)
      .set('x-test-user-id', admin.id)
      .send({ name: 'Updated Project', status: ProjectStatus.ACTIVE })
      .expect(200);
    expect(updated.body.data.status).toBe(ProjectStatus.ACTIVE);

    await request(app.getHttpServer())
      .post(`${projectRoute(project)}/archive`)
      .set('x-test-user-id', admin.id)
      .expect(201);
    const restored = await request(app.getHttpServer())
      .post(`${projectRoute(project)}/restore`)
      .set('x-test-user-id', admin.id)
      .expect(201);
    expect(restored.body.data.status).toBe(ProjectStatus.ACTIVE);
  });

  it('blocks cross-tenant project access and cross-workspace team or scheme assignments', async () => {
    const project = await createProject(`XT${runId.slice(-5)}`);
    await request(app.getHttpServer())
      .get(`${projectRoute(project)}`)
      .set('x-test-user-id', otherTenantUser.id)
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/orgs/${organizationRef}/workspaces/${workspaceRef}/projects`)
      .set('x-test-user-id', admin.id)
      .send({ ...projectPayload(`TM${runId.slice(-5)}`), teamRef: otherTeamRef })
      .expect(404);

    await request(app.getHttpServer())
      .post(`/api/v1/orgs/${organizationRef}/workspaces/${workspaceRef}/projects`)
      .set('x-test-user-id', admin.id)
      .send({
        ...projectPayload(`WF${runId.slice(-5)}`),
        workflowSchemeId: otherSchemeId,
      })
      .expect(400);
  });

  it('manages project membership and prevents project leads from assigning lead privileges', async () => {
    const project = await createProject(`MB${runId.slice(-5)}`);
    await request(app.getHttpServer())
      .post(`${projectRoute(project)}/members`)
      .set('x-test-user-id', admin.id)
      .send({
        userId: sameWorkspaceTarget.id,
        roleKey: ROLE_KEYS.PROJECT_MEMBER,
      })
      .expect(201);
    await request(app.getHttpServer())
      .post(`${projectRoute(project)}/members`)
      .set('x-test-user-id', admin.id)
      .send({ userId: sameWorkspaceTarget.id })
      .expect(409);

    const projectLead = await prisma.role.findUniqueOrThrow({
      where: { key: ROLE_KEYS.PROJECT_LEAD },
    });
    await prisma.projectMember.create({
      data: { projectId: project.id, userId: workspaceMember.id },
    });
    await prisma.projectRoleAssignment.create({
      data: {
        projectId: project.id,
        userId: workspaceMember.id,
        roleId: projectLead.id,
      },
    });

    await request(app.getHttpServer())
      .patch(
        `${projectRoute(project)}/members/${sameWorkspaceTarget.id}/role`,
      )
      .set('x-test-user-id', workspaceMember.id)
      .send({ roleKey: ROLE_KEYS.PROJECT_LEAD })
      .expect(403);

    await request(app.getHttpServer())
      .patch(
        `${projectRoute(project)}/members/${sameWorkspaceTarget.id}/role`,
      )
      .set('x-test-user-id', admin.id)
      .send({ roleKey: ROLE_KEYS.PROJECT_VIEWER })
      .expect(200);

    const currentMember = await request(app.getHttpServer())
      .get(`${projectRoute(project)}/members/me`)
      .set('x-test-user-id', sameWorkspaceTarget.id)
      .expect(200);
    expect(currentMember.body.data.roles[0].key).toBe(ROLE_KEYS.PROJECT_VIEWER);

    await request(app.getHttpServer())
      .delete(
        `${projectRoute(project)}/members/${sameWorkspaceTarget.id}`,
      )
      .set('x-test-user-id', admin.id)
      .expect(200);

    await request(app.getHttpServer())
      .post(`${projectRoute(project)}/members`)
      .set('x-test-user-id', admin.id)
      .send({ userId: otherTenantUser.id })
      .expect(400);
  }, 20000);

  it('manages project teams and components with project-scoped ownership', async () => {
    const project = await createProject(`CP${runId.slice(-5)}`);
    const localTeam = await prisma.team.create({
      data: { ref: `team_${randomUUID().replaceAll('-', '')}`, workspaceId, name: 'Local Team', key: `LT${runId}` },
    });

    await request(app.getHttpServer())
      .patch(`${projectRoute(project)}/team`)
      .set('x-test-user-id', admin.id)
      .send({ teamRef: localTeam.ref })
      .expect(200);
    const team = await request(app.getHttpServer())
      .get(`${projectRoute(project)}/team`)
      .set('x-test-user-id', admin.id)
      .expect(200);
    expect(team.body.data.id).toBe(localTeam.id);

    const created = await request(app.getHttpServer())
      .post(`${projectRoute(project)}/components`)
      .set('x-test-user-id', admin.id)
      .send({ name: 'API', description: 'Backend APIs' })
      .expect(201);
    const componentRef = created.body.data.ref;
    expect(
      (
        await request(app.getHttpServer())
          .get(`${projectRoute(project)}/components`)
          .set('x-test-user-id', admin.id)
          .expect(200)
      ).body.data,
    ).toHaveLength(1);

    await request(app.getHttpServer())
      .patch(`${projectRoute(project)}/components/${componentRef}`)
      .set('x-test-user-id', admin.id)
      .send({ name: 'Public API' })
      .expect(200);
    await request(app.getHttpServer())
      .get(`${projectRoute(project)}/components/${componentRef}`)
      .set('x-test-user-id', admin.id)
      .expect(200);
    await request(app.getHttpServer())
      .delete(`${projectRoute(project)}/components/${componentRef}`)
      .set('x-test-user-id', admin.id)
      .expect(200);

    const otherProject = await prisma.project.create({
      data: {
        ref: `prj_${randomUUID().replaceAll('-', '')}`,
        workspaceId,
        name: 'Other Local Project',
        key: `OL${runId.slice(-5)}`,
      },
    });
    createdProjectIds.push(otherProject.id);
    await request(app.getHttpServer())
      .get(`${projectRoute(otherProject)}/components/${componentRef}`)
      .set('x-test-user-id', admin.id)
      .expect(404);
  }, 20000);

  it('manages project versions and releases versions', async () => {
    const project = await createProject(`VR${runId.slice(-5)}`);
    const created = await request(app.getHttpServer())
      .post(`${projectRoute(project)}/versions`)
      .set('x-test-user-id', admin.id)
      .send({ name: 'v1.0', description: 'First release' })
      .expect(201);
    const versionRef = created.body.data.ref;

    await request(app.getHttpServer())
      .patch(`${projectRoute(project)}/versions/${versionRef}`)
      .set('x-test-user-id', admin.id)
      .send({ description: 'Initial release' })
      .expect(200);
    await request(app.getHttpServer())
      .get(`${projectRoute(project)}/versions/${versionRef}`)
      .set('x-test-user-id', admin.id)
      .expect(200);

    const released = await request(app.getHttpServer())
      .post(`${projectRoute(project)}/versions/${versionRef}/release`)
      .set('x-test-user-id', admin.id)
      .expect(201);
    expect(released.body.data.isReleased).toBe(true);
    expect(released.body.data.releaseDate).toBeTruthy();
    await request(app.getHttpServer())
      .get(`${projectRoute(project)}/versions`)
      .set('x-test-user-id', admin.id)
      .expect(200);
  }, 20000);

  it('cleans up project access when workspace membership is removed', async () => {
    const project = await createProject(`RM${runId.slice(-5)}`);
    await request(app.getHttpServer())
      .post(`${projectRoute(project)}/members`)
      .set('x-test-user-id', admin.id)
      .send({ userId: sameWorkspaceTarget.id })
      .expect(201);

    await request(app.getHttpServer())
      .delete(
        `/api/v1/orgs/${organizationRef}/workspaces/${workspaceRef}/members/${sameWorkspaceTarget.id}`,
      )
      .set('x-test-user-id', admin.id)
      .expect(200);

    const membership = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId: project.id,
          userId: sameWorkspaceTarget.id,
        },
      },
    });
    expect(membership).toBeNull();
  });
});
