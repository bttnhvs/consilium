import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { APP_CONFIG, type AppConfig } from '../config/config.module';

/**
 * Path without the query string (queries can hold search terms about health)
 * and without the token of a shared link, which would open the documents.
 */
export function pathOnly(url: string | undefined): string {
  return ((url ?? '').split('?')[0] ?? '').replace(
    /^(\/s|.*\/public\/shares)\/[^/]+/i,
    '$1/…',
  );
}

/**
 * Structured JSON logs with ids and metrics only (CLAUDE.md privacy rules):
 * no bodies, no query strings, no cookies or auth headers.
 */
@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        pinoHttp: {
          level: config.LOG_LEVEL,
          genReqId: (req: IncomingMessage) => {
            const header = req.headers['x-request-id'];
            return typeof header === 'string' && header.length <= 64
              ? header
              : randomUUID();
          },
          autoLogging: {
            ignore: (req: IncomingMessage) =>
              pathOnly(req.url).endsWith('/health'),
          },
          serializers: {
            req: (req: { id: string; method: string; url: string }) => ({
              id: req.id,
              method: req.method,
              path: pathOnly(req.url),
            }),
            res: (res: ServerResponse) => ({ statusCode: res.statusCode }),
          },
          redact: ['req.headers', 'res.headers'],
          transport:
            config.NODE_ENV === 'development'
              ? { target: 'pino-pretty', options: { singleLine: true } }
              : undefined,
        },
      }),
    }),
  ],
})
export class LoggingModule {}
