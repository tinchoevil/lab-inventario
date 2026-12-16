import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { resolve } from 'node:path';

async function main() {
  const client = createClient({
    url: process.env.DATABASE_URL ?? 'file:./local.db',
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  });
  await migrate(drizzle(client), {
    migrationsFolder: resolve(import.meta.dirname, '../../drizzle'),
  });
  console.log('Migraciones aplicadas');
  client.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
