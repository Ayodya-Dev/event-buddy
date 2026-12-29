import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PaymentMethod,
  RegistrationPaymentStatus,
  RegistrationStatus,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { DOC_TYPES } from '../../files/files.constants';

export class CreatePublicRegistrationDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  packageId: string;

  @ApiProperty({ example: 'Kasun Perera' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  fullName: string;

  @ApiPropertyOptional({ example: 'Perera Holdings (Pvt) Ltd' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  businessName?: string;

  @ApiPropertyOptional({ example: 'Managing Director' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  designation?: string;

  @ApiPropertyOptional({ example: 'Best Emerging Entrepreneur' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  awardCategory?: string;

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

  @ApiPropertyOptional({ example: 'kasun@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({ example: 'No. 42, Galle Road, Colombo 03' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(400)
  address: string;

  @ApiPropertyOptional({ example: 'Colombo' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ example: '901234567V' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  nicOrPassport?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  guestCount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiProperty({ enum: [PaymentMethod.PAYHERE, PaymentMethod.BANK_TRANSFER] })
  @IsIn([PaymentMethod.PAYHERE, PaymentMethod.BANK_TRANSFER])
  paymentMethod: PaymentMethod;

  @ApiPropertyOptional({
    description: 'Worker referral code from ?ref=... query param',
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  referralCode?: string;

  @ApiPropertyOptional({
    description: 'Personalized lead publicToken from ?lead=... query param',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  leadToken?: string;

  @ApiPropertyOptional({
    description: 'Answers to custom CeremonyFormField questions keyed by field.key',
  })
  @IsOptional()
  @IsObject()
  customAnswers?: Record<string, string | string[]>;

  @ApiPropertyOptional({
    description:
      'Optional FileAsset ID of a bank transfer receipt uploaded directly on the registration form',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  receiptAssetId?: string;

  @ApiPropertyOptional({ example: 'CB-8849201' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  bankReference?: string;

  @ApiPropertyOptional({ example: '2026-08-14' })
  @IsOptional()
  @IsDateString()
  transferDate?: string;
}

export class InitPublicUploadDto {
  @ApiProperty({ enum: ['receipt', 'form-attachment'] })
  @IsIn(['receipt', 'form-attachment'])
  kind: 'receipt' | 'form-attachment';

  @ApiProperty({ example: 'bank-slip.jpg' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  filename: string;

  @ApiProperty({ enum: DOC_TYPES, example: 'image/jpeg' })
  @IsIn(DOC_TYPES)
  contentType: string;
}

export class ConfirmPublicUploadDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  assetId: string;
}

export class InitPublicReceiptUploadDto {
  @ApiProperty({ example: 'bank-slip.jpg' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  filename: string;

  @ApiProperty({ enum: DOC_TYPES, example: 'image/jpeg' })
  @IsIn(DOC_TYPES)
  contentType: string;
}

export class ConfirmPublicReceiptUploadDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  assetId: string;

  @ApiPropertyOptional({ example: 'CB-8849201' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  bankReference?: string;

  @ApiPropertyOptional({ example: '2026-08-14' })
  @IsOptional()
  @IsDateString()
  transferDate?: string;
}

export class CreateAdminRegistrationDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  packageId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  leadId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assignedWorkerId?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  fullName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  businessName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  designation?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  awardCategory?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  phone: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  whatsappNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(400)
  address: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  nicOrPassport?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  guestCount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiProperty({ enum: PaymentMethod, default: PaymentMethod.BANK_TRANSFER })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiPropertyOptional({
    description: 'Optional already-uploaded FileAsset id for a bank receipt',
  })
  @IsOptional()
  @IsString()
  receiptFileId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  bankReference?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  transferDate?: string;
}

export class UpdateRegistrationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  businessName?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  designation?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  awardCategory?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  whatsappNumber?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  guestCount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @ApiPropertyOptional({ enum: RegistrationStatus })
  @IsOptional()
  @IsEnum(RegistrationStatus)
  registrationStatus?: RegistrationStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assignedWorkerId?: string | null;
}

export class ListRegistrationsQueryDto extends PaginationQueryDto {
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
  packageId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assignedWorkerId?: string;

  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({ enum: RegistrationPaymentStatus })
  @IsOptional()
  @IsEnum(RegistrationPaymentStatus)
  paymentStatus?: RegistrationPaymentStatus;

  @ApiPropertyOptional({ enum: RegistrationStatus })
  @IsOptional()
  @IsEnum(RegistrationStatus)
  registrationStatus?: RegistrationStatus;
}
