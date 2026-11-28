import { ApiProperty } from '@nestjs/swagger';
import { Allow } from 'class-validator';

export class SetCustomFieldValueDto {
  @ApiProperty({ description: 'Typed value; validation is based on field type' })
  @Allow()
  value!: unknown;
}
