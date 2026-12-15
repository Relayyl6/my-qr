import { PrismaClient } from '@prisma/client';

const globalForPrisma = global as unknown as { prisma: PrismaClient };

function resolvePrismaDatasourceUrl(): string | undefined {
  // On local Windows, Neon's direct endpoint avoids PgBouncer 10054 socket resets seen on -pooler.
  const raw =
    process.platform === 'win32' && process.env.DATABASE_URL_UNPOOLED
      ? process.env.DATABASE_URL_UNPOOLED
      : process.env.DATABASE_URL;
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw);
    // Prisma 5's Rust engine fails against Neon with channel_binding=require
    parsed.searchParams.delete('channel_binding');
    if (parsed.hostname.includes('-pooler.') && !parsed.searchParams.has('pgbouncer')) {
      parsed.searchParams.set('pgbouncer', 'true');
    } else if (!parsed.hostname.includes('-pooler.')) {
      parsed.searchParams.delete('pgbouncer');
    }
    if (!parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', '5');
    }
    if (!parsed.searchParams.has('connect_timeout')) {
      parsed.searchParams.set('connect_timeout', '20');
    }
    if (!parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', '20');
    }
    return parsed.toString();
  } catch {
    return raw;
  }
}

const resolvedUrl = resolvePrismaDatasourceUrl();

// Use a singleton pattern to avoid creating multiple PrismaClient instances in development
export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    ...(resolvedUrl ? { datasources: { db: { url: resolvedUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
