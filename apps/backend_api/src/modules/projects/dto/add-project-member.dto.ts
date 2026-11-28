import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ROLE_KEYS } from '../../authz/rbac.constants.js';

const ASSIGNABLE_PROJECT_ROLES = [
  ROLE_KEYS.PROJECT_MEMBER,
  ROLE_KEYS.PROJECT_VIEWER,
  ROLE_KEYS.PROJECT_LEAD,
] as const;

export class AddProjectMemberDto {
  @ApiProperty({ example: 'user-id' })
  @IsString()
  @MaxLength(120)
  userId!: string;

  @ApiPropertyOptional({
    enum: ASSIGNABLE_PROJECT_ROLES,
    default: ROLE_KEYS.PROJECT_MEMBER,
  })
  @IsOptional()
  @IsIn(ASSIGNABLE_PROJECT_ROLES)
  roleKey?: (typeof ASSIGNABLE_PROJECT_ROLES)[number];
}
