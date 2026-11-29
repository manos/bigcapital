import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsDateString, IsEnum, IsOptional } from 'class-validator';
import { AccountingBasis } from '@/common/types/AccountingBasis';
import { parseBoolean } from '@/utils/parse-boolean';

export class DashboardOverviewQueryDto {
  @ApiProperty({
    description: 'Start date of the dashboard fiscal period (YYYY-MM-DD).',
    example: '2026-01-01',
  })
  @IsDateString()
  fromDate: string;

  @ApiProperty({
    description: 'End date of the dashboard fiscal period (YYYY-MM-DD).',
    example: '2026-12-31',
  })
  @IsDateString()
  toDate: string;

  @ApiProperty({
    description:
      'As-of date for aging and balance sheet snapshots (YYYY-MM-DD).',
    example: '2026-11-29',
  })
  @IsDateString()
  asDate: string;

  @ApiPropertyOptional({
    description: 'Accounting basis for P&L and balance sheet.',
    enum: AccountingBasis,
    default: AccountingBasis.Cash,
  })
  @IsOptional()
  @IsEnum(AccountingBasis)
  basis?: AccountingBasis;

  @ApiPropertyOptional({
    description: 'Bypass Redis cache and recompute fresh dashboard data.',
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => parseBoolean(value, false))
  @IsBoolean()
  refresh?: boolean;
}
