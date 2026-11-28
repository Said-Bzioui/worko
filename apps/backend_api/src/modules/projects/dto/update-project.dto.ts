import { ApiPropertyOptional } from '@nestjs/swagger';
import { ProjectStatus } from '@said-bzioui/database';
import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const EDITABLE_PROJECT_STATUSES = [
  ProjectStatus.PLANNING,
  ProjectStatus.ACTIVE,
  ProjectStatus.ON_HOLD,
  ProjectStatus.COMPLETED,
] as const;

export class UpdateProjectDto {
  @ApiPropertyOptional({
    example: 'Website Redesign',
    minLength: 2,
    maxLength: 150,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  @Matches(/\S/)
  name?: string;

  @ApiPropertyOptional({ example: 'WEB', minLength: 2, maxLength: 12 })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9]{1,11}$/)
  key?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;

  @ApiPropertyOptional({ enum: EDITABLE_PROJECT_STATUSES })
  @IsOptional()
  @IsIn(EDITABLE_PROJECT_STATUSES)
  status?: (typeof EDITABLE_PROJECT_STATUSES)[number];

  @ApiPropertyOptional({ example: 'team_0123456789abcdef0123456789abcdef', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^team_[0-9a-f]{32}$/)
  teamRef?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  workflowSchemeId?: string | null;

  @ApiPropertyOptional({ example: '2026-11-28', nullable: true })
  @IsOptional()
  @IsDateString()
  startDate?: string | null;

  @ApiPropertyOptional({ example: '2027-03-01', nullable: true })
  @IsOptional()
  @IsDateString()
  dueDate?: string | null;
}
