import { TestBed } from '@angular/core/testing';
import { InstallService } from './install.service';

function offer(outcome: 'accepted' | 'dismissed') {
  return Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn().mockResolvedValue({ outcome }),
  });
}

describe('InstallService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, 'androidBridge');
    Reflect.deleteProperty(window, 'onbeforeinstallprompt');
  });

  function started(): InstallService {
    const service = TestBed.inject(InstallService);
    service.start();
    return service;
  }

  it('shows the button when the browser offers to install', async () => {
    const service = started();
    expect(service.way()).toBe('other');

    const event = offer('accepted');
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(service.way()).toBe('button');

    expect(await service.install()).toBe(true);
    expect(service.way()).toBe('installed');
  });

  it('points to the menu after a no, since an offer works once', async () => {
    Object.assign(window, { onbeforeinstallprompt: null });
    const service = started();
    const event = offer('dismissed');
    window.dispatchEvent(event);

    expect(await service.install()).toBe(false);
    expect(service.way()).toBe('menu');
    expect(await service.install()).toBe(false);
    expect(event.prompt).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5, 'iphone'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, 'iphone'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, 'other'],
  ])('%s with %i touch points: %s', (agent, touch, way) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(agent);
    Object.defineProperty(navigator, 'maxTouchPoints', {
      value: touch,
      configurable: true,
    });
    expect(started().way()).toBe(way);
    Reflect.deleteProperty(navigator, 'maxTouchPoints');
  });

  it('has nothing to offer inside the Android app', () => {
    Object.assign(window, { androidBridge: {} });
    expect(started().way()).toBe('installed');
  });
});
