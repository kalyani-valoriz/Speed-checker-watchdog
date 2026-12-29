import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Strategy } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { IsPublicHttpUrl } from '../../common/url-validator.js';

export class CreateSiteDto {
  @ApiProperty({ example: 'https://example.com' })
  @IsPublicHttpUrl()
  url!: string;

  @ApiPropertyOptional({ enum: Strategy, default: Strategy.MOBILE })
  @IsOptional()
  @IsEnum(Strategy)
  strategy?: Strategy = Strategy.MOBILE;

  @ApiPropertyOptional({ example: 10, minimum: 1, maximum: 100, default: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  dropThreshold?: number = 10;
}
