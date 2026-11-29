import en from '../../../../public/i18n/en.json';
import hu from '../../../../public/i18n/hu.json';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    keys(child, prefix ? `${prefix}.${key}` : key),
  );
}

function params(text: unknown): string[] {
  return typeof text === 'string'
    ? [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1] ?? '').sort()
    : [];
}

function lookup(source: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        typeof node === 'object' && node !== null
          ? (node as Record<string, unknown>)[part]
          : undefined,
      source,
    );
}

describe('i18n files', () => {
  it('hu and en have the same keys', () => {
    expect(keys(en).sort()).toEqual(keys(hu).sort());
  });

  it('every message uses the same parameters in both languages', () => {
    for (const key of keys(hu)) {
      expect(params(lookup(en, key)), key).toEqual(params(lookup(hu, key)));
    }
  });

  it('has no empty messages', () => {
    for (const source of [hu, en]) {
      for (const key of keys(source)) {
        expect(String(lookup(source, key)).trim(), key).not.toBe('');
      }
    }
  });
});
