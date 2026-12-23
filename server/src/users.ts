import { getDb } from './db';
import { Prisma, type User } from './generated/prisma/client';


export type NewUser = Pick<User, 'email' | 'displayName' | 'passwordHash'>;

export interface UserStore {
  /** Returns null when the email is already registered. */
  create(data: NewUser): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  makeAdmin(email: string): Promise<boolean>;
  ping(): Promise<void>;
}

export function prismaUserStore(connectionString: string): UserStore {
  const db = getDb(connectionString);
  return {
    async create(data) {
      try {
        return await db.user.create({ data });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null;
        throw error;
      }
    },
    findByEmail: (email) => db.user.findUnique({ where: { email } }),
    findById: (id) => db.user.findUnique({ where: { id } }),
    async makeAdmin(email) {
      const { count } = await db.user.updateMany({ where: { email }, data: { role: 'ADMIN' } });
      return count === 1;
    },
    async ping() {
      await db.$queryRaw`SELECT 1`;
    },
  };
}