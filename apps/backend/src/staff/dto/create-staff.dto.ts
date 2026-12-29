import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Role } from '../../types/role.enum';

export class CreateStaffDto {
  @ApiProperty({ example: 'worker4@rbea.lk' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Nimal Silva' })
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty({ example: 'password123', minLength: 8 })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiProperty({ enum: Role, isArray: true, example: [Role.WORKER] })
  @IsArray()
  @ArrayNotEmpty()
  @IsEnum(Role, { each: true })
  roles: Role[];

  @ApiPropertyOptional({ example: 'WhatsApp Desk 4' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  workerDisplayName?: string;

  @ApiPropertyOptional({ example: '+94771000004' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  whatsappNumber?: string;

  @ApiPropertyOptional({ example: 'w4' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  referralCode?: string;
}

export class UpdateWorkerProfileDto {
  @ApiProperty({ example: 'WhatsApp Desk 1' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  displayName: string;

  @ApiProperty({ example: '+94771000001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  whatsappNumber: string;

  @ApiProperty({ example: 'w1' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  referralCode: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
