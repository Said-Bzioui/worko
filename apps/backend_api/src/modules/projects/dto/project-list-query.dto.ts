import { ApiPropertyOptional } from '@nestjs/swagger';
import { ProjectStatus } from '@said-bzioui/database';
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';

export class ProjectListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ProjectStatus })
  @IsOptional()
  @IsIn(Object.values(ProjectStatus))
  status?: ProjectStatus;

  @ApiPropertyOptional({ example: 'team_0123456789abcdef0123456789abcdef' })
  @IsOptional()
  @IsString()
  @Matches(/^team_[0-9a-f]{32}$/)
  teamRef?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
