import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { API_PREFIX } from '../api-prefix';

/** Only our own files run; Angular puts component styles in <style> tags. */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // PDF.js decodes some images with WebAssembly.
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const HASHED = /-[A-Z0-9]{8}\.(js|css|woff2?)$/;

export function securityHeaders(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), geolocation=(), microphone=()',
  );
  // Ignored over plain http, so it does no harm on localhost.
  res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  // Health data: the browser must not keep a copy on the disk of the device.
  if (req.path.startsWith(`/${API_PREFIX}`)) {
    res.setHeader('Cache-Control', 'private, no-store');
  }
  next();
}

/**
 * In the release the API also hands out the built web app: one address, so
 * no CORS, and the session cookie stays first-party.
 */
export function serveWeb(app: NestExpressApplication, folder: string): void {
  app.useStaticAssets(folder, {
    index: false,
    setHeaders: (res: Response, path: string) => {
      res.setHeader(
        'Cache-Control',
        HASHED.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache',
      );
    },
  });
  // Every other page address is the app's own; it has its router.
  app.use((req: Request, res: Response, next: NextFunction) => {
    const page =
      (req.method === 'GET' || req.method === 'HEAD') &&
      !req.path.startsWith(`/${API_PREFIX}`) &&
      !/\.\w+$/.test(req.path);
    if (!page) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(join(folder, 'index.html'));
  });
}
