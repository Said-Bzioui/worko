import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthGuard } from '../../lib/better-auth/auth.guard.js';
import type { AuthenticatedUser } from '../../lib/better-auth/auth.types.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

describe('UsersController', () => {
  let controller: UsersController;

  const mockUser: AuthenticatedUser = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    name: 'Said',
    email: 'said@example.test',
    image: null,
    emailVerified: true,
  };

  const profile = {
    ...mockUser,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  const mockUsersService = {
    getUserById: vi.fn().mockResolvedValue(profile),
    updateUser: vi.fn().mockResolvedValue({ ...profile, name: 'Said Updated' }),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleBuilder = Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: mockUsersService }],
    }).overrideGuard(AuthGuard).useValue({ canActivate: () => true });
    const module: TestingModule = await moduleBuilder.compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('loads only the authenticated user profile', async () => {
    await expect(controller.getCurrentUser(mockUser)).resolves.toEqual(profile);
    expect(mockUsersService.getUserById).toHaveBeenCalledWith(mockUser.id);
  });

  it('updates only the authenticated user profile', async () => {
    await expect(
      controller.updateCurrentUser(mockUser, { name: 'Said Updated' }),
    ).resolves.toMatchObject({ name: 'Said Updated' });
    expect(mockUsersService.updateUser).toHaveBeenCalledWith(mockUser.id, {
      name: 'Said Updated',
    });
  });
});
