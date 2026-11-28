import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { ROLE_KEYS } from '../../authz/rbac.constants.js';

const ASSIGNABLE_PROJECT_ROLES = [
  ROLE_KEYS.PROJECT_MEMBER,
  ROLE_KEYS.PROJECT_VIEWER,
  ROLE_KEYS.PROJECT_LEAD,
] as const;

export class UpdateProjectMemberRoleDto {
  @ApiProperty({ enum: ASSIGNABLE_PROJECT_ROLES })
  @IsIn(ASSIGNABLE_PROJECT_ROLES)
  roleKey!: (typeof ASSIGNABLE_PROJECT_ROLES)[number];
}
