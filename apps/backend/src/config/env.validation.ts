import * as Joi from 'joi';

/**
 * Cloud storage config is required only when FILES_DRIVER=s3, mirroring how
 * MAIL_TRANSPORT gates the Brevo key. This is what lets a fresh clone of the
 * template boot with nothing but Postgres.
 */
const whenS3 = (schema: Joi.StringSchema) =>
  Joi.string().when('FILES_DRIVER', {
    is: 's3',
    then: schema.required(),
    otherwise: Joi.string().allow('').optional(),
  });

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string().required(),
  PORT: Joi.number().optional().default(9000),

  JWT_PRIVATE_KEY_PATH: Joi.string().required(),
  JWT_PUBLIC_KEY_PATH: Joi.string().required(),
  AUTH_EXCHANGE_SECRET: Joi.string().when('NODE_ENV', {
    is: 'production',
    then: Joi.string().min(32).required().messages({
      'any.required':
        'AUTH_EXCHANGE_SECRET must be set in production — generate one with: openssl rand -base64 32',
      'string.min':
        'AUTH_EXCHANGE_SECRET must be at least 32 characters in production — generate one with: openssl rand -base64 32',
    }),
    otherwise: Joi.string()
      .optional()
      .default('local-auth-exchange-secret-please-change'),
  }),
  ACCESS_TOKEN_TTL: Joi.string().optional().default('15m'),
  REFRESH_TOKEN_TTL: Joi.string().optional().default('30d'),
  ALLOWED_ORIGINS: Joi.string()
    .optional()
    .default('http://localhost:3000,http://localhost:3001'),

  DATABASE_URL: Joi.string().required(),
  DATA_ENCRYPTION_KEY: Joi.string().required(),

  FILES_DRIVER: Joi.string().valid('local', 's3').optional().default('local'),
  LOCAL_STORAGE_DIR: Joi.string().optional().default('./storage'),
  AWS_REGION: whenS3(Joi.string()),
  ASSETS_BUCKET: whenS3(Joi.string()),
  AWS_ACCESS_KEY_ID: whenS3(Joi.string()),
  AWS_SECRET_ACCESS_KEY: whenS3(Joi.string()),
  CLOUDFRONT_DOMAIN: whenS3(Joi.string()),
  CLOUDFRONT_KEY_PAIR_ID: whenS3(Joi.string()),
  CLOUDFRONT_PRIVATE_KEY_PATH: Joi.string().allow('').optional(),
  CLOUDFRONT_PRIVATE_KEY_B64: Joi.string().allow('').optional(),
  DATA_ENCRYPTION_KMS_KEY_ARN: Joi.string().allow('').optional(),

  FILE_ORPHAN_TTL_HOURS: Joi.number().integer().min(1).optional().default(24),

  MAIL_TRANSPORT: Joi.string().valid('brevo', 'log').optional().default('log'),
  BREVO_API_KEY: Joi.string().when('MAIL_TRANSPORT', {
    is: 'brevo',
    then: Joi.required(),
    otherwise: Joi.string().allow('').optional(),
  }),
  MAIL_FROM_EMAIL: Joi.string()
    .email()
    .optional()
    .default('no-reply@rbea.lk'),
  MAIL_FROM_NAME: Joi.string()
    .optional()
    .default('Royal Business Excellence Award'),
  APP_WEB_URL: Joi.string().uri().optional().default('http://localhost:3000'),
  API_PUBLIC_URL: Joi.string()
    .uri()
    .optional()
    .default('http://localhost:9000'),

  // PayHere (Sri Lanka / LKR) — optional so local dev works with Bank Transfer first.
  PAYHERE_MERCHANT_ID: Joi.string().allow('').optional(),
  PAYHERE_MERCHANT_SECRET: Joi.string().allow('').optional(),
  PAYHERE_SANDBOX: Joi.boolean().optional().default(true),
  PAYHERE_NOTIFY_URL: Joi.string().allow('').optional(),

  // Seed admin (bun run db:seed)
  ADMIN_EMAIL: Joi.string().email().optional(),
  ADMIN_USERNAME: Joi.string().optional(),
  ADMIN_PASSWORD: Joi.string().optional(),
});
