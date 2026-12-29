import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FormFieldType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class FormFieldOptionDto {
  @ApiProperty({ example: '1 - 3 years' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  label: string;

  @ApiPropertyOptional({ example: 'වසර 1 - 3' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  labelSi?: string;
}

export class CreateFormFieldDto {
  @ApiProperty({ example: 'Years in Business' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  label: string;

  @ApiPropertyOptional({ example: 'ව්‍යාපාරයේ පළපුරුද්ද (වසර ගණන)' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  labelSi?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  helpText?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  helpTextSi?: string;

  @ApiProperty({ enum: FormFieldType, default: FormFieldType.SHORT_TEXT })
  @IsEnum(FormFieldType)
  type: FormFieldType;

  @ApiPropertyOptional({ type: [FormFieldOptionDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FormFieldOptionDto)
  options?: FormFieldOptionDto[];

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class UpdateFormFieldDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  label?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  labelSi?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  helpText?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  helpTextSi?: string | null;

  @ApiPropertyOptional({ enum: FormFieldType })
  @IsOptional()
  @IsEnum(FormFieldType)
  type?: FormFieldType;

  @ApiPropertyOptional({ type: [FormFieldOptionDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FormFieldOptionDto)
  options?: FormFieldOptionDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class ReorderFormFieldsDto {
  @ApiProperty({ type: [String], description: 'Ordered array of field IDs' })
  @IsArray()
  @IsString({ each: true })
  fieldIds: string[];
}
