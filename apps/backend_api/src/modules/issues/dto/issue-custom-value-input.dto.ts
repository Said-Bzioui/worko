import { ApiProperty } from '@nestjs/swagger';
import { Allow, IsUUID } from 'class-validator';

export class IssueCustomValueInputDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  fieldId!: string;

  @ApiProperty({ description: 'Validated against the selected custom field type' })
  @Allow()
  value!: unknown;
}
