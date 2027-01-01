import { usageItems } from './usage';

const run = (agentId: string, tokens: number, documents = 0, calls = 1) => ({
  agentId,
  tokens,
  calls,
  documents,
});

describe('usageItems', () => {
  it('adds the steps of a purpose, but counts a document once', () => {
    const items = usageItems(
      [
        run('ingestion.transcribe', 100, 2, 5),
        run('ingestion.extract', 50, 2, 2),
        run('router', 10),
        run('cardio', 30),
        run('review', 5),
        run('document.explain', 7, 1, 3),
        run('search.embed', 2, 0, 9),
      ],
      1,
    );
    expect(items).toEqual([
      { purpose: 'questions', count: 1, tokens: 45 },
      { purpose: 'documents', count: 2, tokens: 150 },
      { purpose: 'explanations', count: 3, tokens: 7 },
      { purpose: 'search', count: 9, tokens: 2 },
    ]);
  });

  it('lists every purpose when nothing ran', () => {
    expect(usageItems([], 0).map(({ count }) => count)).toEqual([0, 0, 0, 0]);
  });
});
