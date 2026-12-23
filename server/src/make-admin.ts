import { loadConfig } from './config';
import { prismaUserStore } from './users';

const email = process.argv[2]?.toLowerCase();
if (!email) throw new Error('Usage: npm run make-admin -w server -- you@example.com');

const done = await prismaUserStore(loadConfig().databaseUrl).makeAdmin(email);
console.log(done ? `${email} is now an admin` : 'No user with that email. Sign up first.');
process.exit(done ? 0 : 1);