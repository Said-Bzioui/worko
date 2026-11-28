import { ApiProperty } from '@nestjs/swagger';
import { IssueLinkType } from '@said-bzioui/database';
import { IsEnum, IsUUID } from 'class-validator';

export class CreateIssueLinkDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  targetIssueId!: string;

  @ApiProperty({ enum: IssueLinkType })
  @IsEnum(IssueLinkType)
  linkType!: IssueLinkType;
}
