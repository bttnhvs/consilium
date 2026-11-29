import { TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../../testing/transloco-testing';
import { LoginFormComponent } from './login-form.component';

async function setup() {
  await TestBed.configureTestingModule({
    imports: [LoginFormComponent, translocoTesting()],
  }).compileComponents();
  const fixture = TestBed.createComponent(LoginFormComponent);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const query = <T extends Element>(selector: string) => {
    const found = el.querySelector<T>(selector);
    if (!found) throw new Error(`Missing ${selector}`);
    return found;
  };
  const type = async (selector: string, value: string) => {
    const input = query<HTMLInputElement>(selector);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const submit = async () => {
    query<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };
  return { fixture, el, query, type, submit };
}

describe('LoginFormComponent', () => {
  it('labels both fields', async () => {
    const { query } = await setup();
    expect(query('label[for="auth-email"]').textContent).toContain(
      'E-mail-cím',
    );
    expect(query('label[for="auth-password"]').textContent).toContain('Jelszó');
  });

  it('shows field errors on submit and does not emit', async () => {
    const { fixture, el, submit } = await setup();
    const emitted: unknown[] = [];
    fixture.componentInstance.submitted.subscribe((v) => emitted.push(v));

    await submit();

    expect(emitted).toHaveLength(0);
    expect(el.querySelector('#auth-email-error')?.textContent).toContain(
      'Add meg az e-mail-címedet.',
    );
    expect(el.querySelector('#auth-email')?.getAttribute('aria-invalid')).toBe(
      'true',
    );
    expect(
      el.querySelector('#auth-email')?.getAttribute('aria-describedby'),
    ).toBe('auth-email-error');
  });

  it('emits the credentials when valid', async () => {
    const { fixture, type, submit } = await setup();
    const emitted: unknown[] = [];
    fixture.componentInstance.submitted.subscribe((v) => emitted.push(v));

    await type('#auth-email', 'eszter@example.com');
    await type('#auth-password', 'correct horse battery');
    await submit();

    expect(emitted).toEqual([
      { email: 'eszter@example.com', password: 'correct horse battery' },
    ]);
  });

  it('shows a server error as an alert', async () => {
    const { fixture, el } = await setup();
    fixture.componentRef.setInput('errorCode', 'invalid_credentials');
    await fixture.whenStable();

    const alert = el.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Hibás e-mail-cím vagy jelszó.');
  });

  it('disables the button while pending', async () => {
    const { fixture, query } = await setup();
    fixture.componentRef.setInput('pending', true);
    await fixture.whenStable();

    const button = query<HTMLButtonElement>('button[type="submit"]');
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Belépés…');
  });
});
