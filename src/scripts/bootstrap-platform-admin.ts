import { existsSync } from 'node:fs';
import { connect, disconnect, model } from 'mongoose';
import { User, UserSchema } from '../modules/identity/user.schema.js';
import { hashPassword } from '../modules/identity/security/password.js';

// Run once from a trusted machine. Never expose this operation as an HTTP route.
if (existsSync('.env')) process.loadEnvFile('.env');

const uri = process.env.MONGODB_URI;
const email = process.env.PLATFORM_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.PLATFORM_ADMIN_PASSWORD;
if (!uri || !email || !password || password.length < 12) {
  throw new Error('Set MONGODB_URI, PLATFORM_ADMIN_EMAIL and a 12+ character PLATFORM_ADMIN_PASSWORD in .env');
}

await connect(uri, { dbName: process.env.MONGODB_DB_NAME ?? 'hrms' });
try {
  const Users = model(User.name, UserSchema);
  if (await Users.exists({ accountType: 'platform' })) {
    throw new Error('A platform superadmin already exists; refusing to create another through bootstrap');
  }
  await Users.create({ businessId: null, email, accountType: 'platform', status: 'active', passwordHash: await hashPassword(password) });
  process.stdout.write('Platform superadmin created. Remove PLATFORM_ADMIN_PASSWORD from .env now.\n');
} finally {
  await disconnect();
}
