import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  LeadActivityType,
  LeadSource,
  LeadStatus,
} from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class CreateLeadDto {
  @ApiPropertyOptional({
    description: 'Defaults to the currently active ceremony if omitted',
  })
  @IsOptional()
  @IsString()
  ceremonyId?: string;

  @ApiPropertyOptional({
    description:
      'Assigned worker userId. Ignored for WORKER role (always assigned to self).',
  })
  @IsOptional()
  @IsString()
  assignedWorkerId?: string;

  @ApiProperty({ example: 'Kasun Perera' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  fullName: string;

  @ApiProperty({ example: '0771234567' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  phone: string;

  @ApiPropertyOptional({ example: '0771234567' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  whatsappNumber?: string;

  @ApiPropertyOptional({ example: 'Perera Holdings (Pvt) Ltd' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  businessName?: string;

  @ApiPropertyOptional({ example: 'Colombo 07' })
  @IsOptional()
  @IsString()
  @MaxLength(400)
  address?: string;

  @ApiPropertyOptional({ enum: LeadSource, default: LeadSource.FACEBOOK_AD })
  @IsOptional()
  @IsEnum(LeadSource)
  source?: LeadSource;

  @ApiPropertyOptional({ enum: LeadStatus, default: LeadStatus.NEW })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  interestedPackageId?: string;

  @ApiPropertyOptional({ example: '2026-08-15T10:00:00+05:30' })
  @IsOptional()
  @IsDateString()
  nextFollowUpAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class UpdateLeadDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assignedWorkerId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  whatsappNumber?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  businessName?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  address?: string | null;

  @ApiPropertyOptional({ enum: LeadSource })
  @IsOptional()
  @IsEnum(LeadSource)
  source?: LeadSource;

  @ApiPropertyOptional({ enum: LeadStatus })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  interestedPackageId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  nextFollowUpAt?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  lastContactedAt?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class AddLeadActivityDto {
  @ApiPropertyOptional({
    enum: LeadActivityType,
    default: LeadActivityType.NOTE,
  })
  @IsOptional()
  @IsEnum(LeadActivityType)
  type?: LeadActivityType;

  @ApiProperty({ example: 'Called customer, asked to call back tomorrow evening.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  note: string;

  @ApiPropertyOptional({ enum: LeadStatus })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  nextFollowUpAt?: string | null;
}

export class ListLeadsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ceremonyId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assignedWorkerId?: string;

  @ApiPropertyOptional({ enum: LeadStatus })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @ApiPropertyOptional({
    enum: ['overdue', 'today', 'due', 'callback', 'unregistered', 'converted'],
  })
  @IsOptional()
  @IsIn(['overdue', 'today', 'due', 'callback', 'unregistered', 'converted'])
  followUpFilter?:
    | 'overdue'
    | 'today'
    | 'due'
    | 'callback'
    | 'unregistered'
    | 'converted';
}

export class CheckDuplicateLeadQueryDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  phone: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ceremonyId?: string;
}
