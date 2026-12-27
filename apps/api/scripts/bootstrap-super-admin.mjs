import 'dotenv/config';
import { PrismaService } from '../dist/infrastructure/database/prisma.service.js';
import { hashPassword } from '../dist/modules/auth/application/password-hasher.js';
import { validatePasswordStrength } from '../dist/modules/auth/application/password-policy.js';

const confirmation = process.env.BOOTSTRAP_SUPER_ADMIN_CONFIRM;
const email = process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_SUPER_ADMIN_PASSWORD;
const databaseUrl = process.env.DATABASE_URL;
const allowLocalDevDatabase = process.env.BOOTSTRAP_ALLOW_LOCAL_DEV_DATABASE;

if (confirmation !== 'CREATE_FIRST_SUPER_ADMIN') {
  throw new Error('Set BOOTSTRAP_SUPER_ADMIN_CONFIRM=CREATE_FIRST_SUPER_ADMIN to proceed.');
}

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('BOOTSTRAP_SUPER_ADMIN_EMAIL must be a valid email address.');
}

const policy = validatePasswordStrength(password, { email });

if (!password || password.length < 16 || !policy.valid) {
  throw new Error(
    `BOOTSTRAP_SUPER_ADMIN_PASSWORD fails the password policy (16-128 chars, strong complexity, not personal/common): ${policy.errors.join(' ')}`,
  );
}

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required.');
}

const parsedDatabaseUrl = new URL(databaseUrl);
const databaseName = decodeURIComponent(parsedDatabaseUrl.pathname.replace(/^\//, ''));
const databaseHost = parsedDatabaseUrl.hostname.toLowerCase();

// Never allow bootstrap against the shadow database.
if (databaseName === 'ghanadchi_shadow') {
  throw new Error('Refusing to bootstrap an administrator in the Prisma shadow database.');
}

// Local development is allowed only with a second, explicit opt-in and a local DB host.
// Production remains blocked from using the development database.
if (databaseName === 'ghanadchi_dev') {
  const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(databaseHost);

  if (process.env.NODE_ENV === 'production' || !isLocalHost) {
    throw new Error('Refusing to bootstrap in ghanadchi_dev unless running locally outside production.');
  }

  if (allowLocalDevDatabase !== 'ALLOW_LOCAL_GHANADCHI_DEV_BOOTSTRAP') {
    throw new Error(
      'Local dev bootstrap requires BOOTSTRAP_ALLOW_LOCAL_DEV_DATABASE=ALLOW_LOCAL_GHANADCHI_DEV_BOOTSTRAP.',
    );
  }
}

const prisma = new PrismaService();

try {
  await prisma.$connect();

  await prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`
        WITH lock AS MATERIALIZED (
          SELECT pg_advisory_xact_lock(
            hashtextextended('ghanadchi:first-super-admin', 0)
          )
        )
        SELECT COUNT(*)::int AS locked FROM lock
      `;

      const existingAdmin = await tx.user.count({
        where: {
          platformRole: 'SUPER_ADMIN',
          deletedAt: null,
        },
      });

      if (existingAdmin > 0) {
        throw new Error('A SUPER_ADMIN already exists; bootstrap is permanently closed.');
      }

      const existingUser = await tx.user.findFirst({
        where: { email },
        select: { id: true },
      });

      if (existingUser) {
        throw new Error('The requested email is already registered; bootstrap will not modify it.');
      }

      const createdUser = await tx.user.create({
        data: {
          email,
          passwordHash: await hashPassword(password),
          status: 'ACTIVE',
          platformRole: 'SUPER_ADMIN',
          emailVerifiedAt: new Date(),
          passwordChangedAt: new Date(),
        },
        select: { id: true },
      });

      await tx.securityAuditEvent.create({
        data: {
          eventType: 'SUPER_ADMIN_BOOTSTRAPPED',
          outcome: 'SUCCESS',
          actorUserId: createdUser.id,
          subjectUserId: createdUser.id,
          metadata: { method: 'cli-bootstrap' },
        },
      });
    },
    { isolationLevel: 'Serializable' },
  );

  process.stdout.write(
    `First SUPER_ADMIN created for ${email} in database ${databaseName}. TOTP two-factor authentication must be enrolled on first login.\n`,
  );
} finally {
  await prisma.$disconnect();
}