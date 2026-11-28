import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateProjectDto {
  @ApiProperty({ example: 'Website Redesign', minLength: 2, maxLength: 150 })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  @Matches(/\S/)
  name!: string;

  @ApiProperty({ example: 'WEB', minLength: 2, maxLength: 12 })
  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9]{1,11}$/, {
    message:
      'key must start with a letter and contain 2 to 12 letters or numbers',
  })
  key!: string;

  @ApiPropertyOptional({
    example: 'A short project description',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;

  @ApiPropertyOptional({ example: 'team_0123456789abcdef0123456789abcdef', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^team_[0-9a-f]{32}$/)
  teamRef?: string | null;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  workflowSchemeId?: string | null;

  @ApiPropertyOptional({ example: '2026-11-28' })
  @IsOptional()
  @IsDateString()
  startDate?: string | null;

  @ApiPropertyOptional({ example: '2027-03-01' })
  @IsOptional()
  @IsDateString()
  dueDate?: string | null;
}
