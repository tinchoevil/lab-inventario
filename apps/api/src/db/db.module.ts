import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@libsql/client';
import { drizzle, LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from './schema.js';

export const DB = Symbol('DB');
export type Db = LibSQLDatabase<typeof schema>;

@Global()
@Module({
  providers: [
    {
      provide: DB,
      inject: [ConfigService],
      useFactory: (config: ConfigService): Db => {
        const client = createClient({
          url: config.get<string>('DATABASE_URL') ?? 'file:./local.db',
          authToken: config.get<string>('DATABASE_AUTH_TOKEN') || undefined,
        });
        return drizzle(client, { schema });
      },
    },
  ],
  exports: [DB],
})
export class DbModule {}
