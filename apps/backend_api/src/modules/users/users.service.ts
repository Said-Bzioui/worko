import { Injectable, NotFoundException } from '@nestjs/common';
import type { User } from '@said-bzioui/database';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import { UserLogger } from './user.logger.js';

type UserProfile = Pick<
  User,
  'id' | 'name' | 'email' | 'image' | 'emailVerified' | 'createdAt' | 'updatedAt'
>;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: UserLogger,
  ) {}

  async getUserById(id: string): Promise<UserProfile> {
    this.logger.log('Finding authenticated user profile');
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User profile not found');
    }
    return user;
  }

  async updateUser(id: string, dto: UpdateUserDto): Promise<UserProfile> {
    this.logger.log('Updating authenticated user profile');
    await this.getUserById(id);

    return this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.image !== undefined ? { image: dto.image } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }
}
