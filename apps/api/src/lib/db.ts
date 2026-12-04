import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '#src/generated/prisma/client.js';

export type Db = PrismaClient;
export type DbClient = Db | Prisma.TransactionClient;

export function createDb(connectionString: string): Db {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 2_000 }),
  });
}
