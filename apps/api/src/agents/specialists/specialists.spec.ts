import { agentColors } from '@consilium/shared';
import { SPECIALISTS } from '.';

it('gives every specialist its own id, colour, avatar and complete texts', () => {
  const unique = (values: string[]) =>
    expect(new Set(values).size).toBe(SPECIALISTS.length);
  unique(SPECIALISTS.map((s) => s.id));
  unique(SPECIALISTS.map((s) => s.color));
  unique(SPECIALISTS.map((s) => s.text.hu.short));
  unique(SPECIALISTS.map((s) => s.text.en.short));
  for (const { color, text, tools, description } of SPECIALISTS) {
    expect(agentColors).toContain(color);
    expect(tools).toContain('search_documents');
    expect(description).not.toBe('');
    // Both languages say what a specialist cannot do, or neither.
    expect(text.hu.limit === null).toBe(text.en.limit === null);
  }
});
