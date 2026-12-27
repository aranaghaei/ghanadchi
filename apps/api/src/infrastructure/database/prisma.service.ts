import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error('DATABASE_URL is not configured.');
    }

    // Prisma ORM 7 delegates pooling to node-postgres. Keep the pool
    // conservative per API instance and bound connection/lock/idle waits.
    const adapter = new PrismaPg({
      connectionString,
      max: 10,
      application_name: 'ghanadchi-api',
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      statement_timeout: 30_000,
      lock_timeout: 10_000,
      idle_in_transaction_session_timeout: 30_000,
    });

    super({
      adapter,
      transactionOptions: {
        maxWait: 5_000,
        timeout: 15_000,
        isolationLevel: 'ReadCommitted',
      },
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
