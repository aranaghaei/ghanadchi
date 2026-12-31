import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnvironment } from './env.validation.js';

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Support both monorepo-root and apps/api working directories.
      envFilePath: existsSync(resolve(process.cwd(), 'apps/api/.env'))
        ? resolve(process.cwd(), 'apps/api/.env')
        : resolve(process.cwd(), '.env'),
      cache: true,
      expandVariables: false,
      validate: (config) => {
        const allowedKeys = [
          'NODE_ENV', 'PORT', 'CORS_ORIGINS', 'DATABASE_URL',
          'ZARINPAL_MERCHANT_ID', 'ZARINPAL_SANDBOX',
          'ZARINPAL_ALLOW_SANDBOX_IN_PRODUCTION', 'ZARINPAL_BASE_URL',
          'ZARINPAL_CALLBACK_URL',
          'KAVENEGAR_API_KEY', 'KAVENEGAR_OTP_TEMPLATE', 'KAVENEGAR_RESET_TEMPLATE', 'OTP_HMAC_SECRET',
          'MFA_ENCRYPTION_KEY', 'PUBLIC_WEB_URL',
          'SESSION_IDLE_TTL_MINUTES', 'SESSION_ABSOLUTE_TTL_HOURS',
          'SESSION_MAX_CONCURRENT', 'STEP_UP_TTL_MINUTES',
          'PASSWORD_RESET_TTL_MINUTES','S3_ENDPOINT',
          'S3_REGION',
          'S3_BUCKET',
          'S3_ACCESS_KEY_ID',
          'S3_SECRET_ACCESS_KEY',
          'S3_FORCE_PATH_STYLE',
        ];

        const applicationConfig = Object.fromEntries(
          Object.entries(config).filter(([key]) => allowedKeys.includes(key)),
        );

        return validateEnvironment(applicationConfig);
      },
    }),
  ],
})
export class AppConfigModule {}