import { Global, Module } from '@nestjs/common';
import { type Env, parseEnv } from './env.schema';

/** Injection token for the validated environment. */
export const APP_CONFIG = Symbol('APP_CONFIG');
export type AppConfig = Env;

@Global()
@Module({
  providers: [
    { provide: APP_CONFIG, useFactory: (): AppConfig => parseEnv(process.env) },
  ],
  exports: [APP_CONFIG],
})
export class ConfigModule {}
