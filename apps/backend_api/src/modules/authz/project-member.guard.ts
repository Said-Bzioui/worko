import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { AuthenticatedRequest } from '../../lib/better-auth/auth.types.js';
import { AuthzService } from './authz.service.js';

@Injectable()
export class ProjectMemberGuard implements CanActivate {
  constructor(private readonly authzService: AuthzService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    const projectId = request.params['projectId'];
    if (!projectId || typeof projectId !== 'string' || !isUUID(projectId)) {
      throw new BadRequestException('Invalid projectId UUID');
    }

    const tenant = await this.authzService.assertProjectWorkspaceMember(
      user.id,
      projectId,
    );
    request.tenantContext = {
      ...request.tenantContext,
      ...tenant,
    };
    return true;
  }
}
