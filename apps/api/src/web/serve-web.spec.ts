import type { Request, Response } from 'express';
import { securityHeaders } from './serve-web';

function headersFor(path: string): Map<string, string> {
  const headers = new Map<string, string>();
  const res = {
    setHeader: (name: string, value: string) => headers.set(name, value),
  };
  securityHeaders(
    { path } as Request,
    res as unknown as Response,
    () => undefined,
  );
  return headers;
}

describe('securityHeaders', () => {
  it('keeps every answer of the API out of the browser cache', () => {
    expect(headersFor('/api/v1/measurements').get('Cache-Control')).toBe(
      'private, no-store',
    );
  });

  it('leaves the files of the web app to their own rule', () => {
    expect(headersFor('/main.js').has('Cache-Control')).toBe(false);
  });
});
