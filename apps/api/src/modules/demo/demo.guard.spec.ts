import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AppConfig } from '../../config/config.module';
import { AllowInDemo, DemoGuard } from './demo.guard';

class Handlers {
  plain() {
    return null;
  }
  @AllowInDemo()
  allowed() {
    return null;
  }
}
const handlers = new Handlers();

function passes(
  method: string,
  options: { mode?: 'on' | 'off'; isDemo?: boolean; allowed?: boolean },
): boolean {
  const guard = new DemoGuard(new Reflector(), {
    DEMO_MODE: options.mode ?? 'off',
  } as AppConfig);
  const auth =
    options.isDemo === undefined
      ? undefined
      : { user: { isDemo: options.isDemo } };
  const context = {
    switchToHttp: () => ({ getRequest: () => ({ method, auth }) }),
    getHandler: () => (options.allowed ? handlers.allowed : handlers.plain),
  } as unknown as ExecutionContext;
  try {
    return guard.canActivate(context);
  } catch (error) {
    expect(error).toMatchObject({ body: { code: 'demo_read_only' } });
    return false;
  }
}

describe('DemoGuard', () => {
  it('lets the demo user read, and change nothing', () => {
    expect(passes('GET', { isDemo: true })).toBe(true);
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(passes(method, { isDemo: true }), method).toBe(false);
    }
  });

  it('allows what is marked', () => {
    expect(passes('POST', { isDemo: true, allowed: true })).toBe(true);
  });

  it('refuses sign-up on a demo instance, where nobody is signed in', () => {
    expect(passes('POST', { mode: 'on' })).toBe(false);
  });

  it('leaves everybody else alone', () => {
    expect(passes('DELETE', { isDemo: false })).toBe(true);
    expect(passes('POST', {})).toBe(true);
  });
});
