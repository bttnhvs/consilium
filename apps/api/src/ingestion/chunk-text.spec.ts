import { CHUNK_SIZE, chunkPages } from './chunk-text';

const sentence = (n: number) => `Kitalált mondat száma ${n} a leletben.`;

describe('chunkPages', () => {
  it('keeps a short page in one chunk and skips empty pages', () => {
    expect(
      chunkPages([
        { pageNo: 1, text: '# Lelet\n\nFerritin 11' },
        { pageNo: 2, text: ' \n ' },
        { pageNo: 3, text: 'TSH 2,1' },
      ]),
    ).toEqual([
      { pageNo: 1, chunkNo: 0, content: '# Lelet\nFerritin 11' },
      { pageNo: 3, chunkNo: 1, content: 'TSH 2,1' },
    ]);
  });

  it('stays within the size limit and loses no text', () => {
    const text = Array.from({ length: 90 }, (_, i) => sentence(i)).join('\n\n');
    const chunks = chunkPages([{ pageNo: 1, text }]);
    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks.every((c) => c.content.length <= CHUNK_SIZE)).toBe(true);
    const all = chunks.map((c) => c.content).join('\n');
    for (let i = 0; i < 90; i++) {
      expect(all).toContain(sentence(i));
    }
  });

  it('repeats the end of a chunk at the start of the next', () => {
    const text = Array.from({ length: 60 }, (_, i) => sentence(i)).join('\n\n');
    const [first, second] = chunkPages([{ pageNo: 1, text }]);
    const lastLine = first?.content.split('\n').at(-1) ?? '';
    expect(lastLine).not.toBe('');
    expect(second?.content).toContain(lastLine);
  });

  it('cuts long tables between rows, never inside one', () => {
    const rows = Array.from(
      { length: 60 },
      (_, i) => `| Vizsgálat ${i} | ${i},5 | mmol/l | 1–9 |`,
    );
    const chunks = chunkPages([{ pageNo: 1, text: rows.join('\n') }]);
    for (const line of chunks.flatMap((c) => c.content.split('\n'))) {
      expect(rows).toContain(line);
    }
  });

  it('splits one endless paragraph', () => {
    const chunks = chunkPages([{ pageNo: 1, text: 'x'.repeat(2000) }]);
    expect(chunks.map((c) => c.content.length)).toEqual([800, 800, 400]);
  });
});
