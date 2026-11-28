import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';

export class SetProjectTeamDto {
  @ApiPropertyOptional({ example: 'team_0123456789abcdef0123456789abcdef', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^team_[0-9a-f]{32}$/)
  teamRef?: string | null;
}
