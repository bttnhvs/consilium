import { EmbeddingUnavailableError } from '../../providers/embedding/embedding.types';
import type { EmbeddingService } from '../../providers/embedding/embedding.service';
import type { UsersRepository } from '../auth/users.repository';
import type { SearchRepository } from './search.repository';
import { SearchService } from './search.service';

const passage = (chunkId: string, docType: 'lab' | 'referral') => ({
  chunkId,
  documentId: `doc-${chunkId}`,
  pageNo: 2,
  content: 'Ferritin 11 µg/l',
  title: null,
  originalName: 'scan.pdf',
  docType,
  specialty: null,
  documentDate: '2026-10-14',
  institution: null,
});
const ranked = (id: string) => ({ chunkId: id, documentId: `doc-${id}` });

function setup(options: {
  allowed?: boolean;
  query?: () => Promise<number[]>;
}) {
  const query = vi.fn(options.query ?? (async () => [1]));
  const repository = {
    parseWords: async () => [{ stems: ['ferrit'], words: ['ferritin'] }],
    byWords: async () => [ranked('a')],
    byMeaning: async () => [ranked('b')],
    passages: async () => [passage('a', 'lab'), passage('b', 'referral')],
  };
  const service = new SearchService(
    repository as unknown as SearchRepository,
    { findById: async () => ({}) } as unknown as UsersRepository,
    {
      model: 'm',
      minSimilarity: 0.5,
      allowedFor: () => options.allowed ?? true,
      query,
    } as unknown as EmbeddingService,
  );
  return { service, query };
}

describe('SearchService', () => {
  it('merges both lists and counts types before the type filter', async () => {
    const { service } = setup({});
    const result = await service.search('u', { q: 'ferritin', type: 'lab' });
    expect(result.mode).toBe('hybrid');
    expect(result.countsByType).toEqual({ lab: 1, referral: 1 });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      documentId: 'doc-a',
      title: 'scan.pdf',
      page: 2,
      matchedBy: 'words',
      snippet: [
        { text: 'Ferritin', match: true },
        { text: ' 11 µg/l', match: false },
      ],
    });
  });

  it('sends no query to the vendor without consent', async () => {
    const { service, query } = setup({ allowed: false });
    const result = await service.search('u', { q: 'ferritin' });
    expect(query).not.toHaveBeenCalled();
    expect(result.mode).toBe('words');
    expect(result.items.map((i) => i.documentId)).toEqual(['doc-a']);
  });

  it('still answers by words when the vendor is down', async () => {
    const { service } = setup({
      query: async () => {
        throw new EmbeddingUnavailableError('api 429');
      },
    });
    const result = await service.search('u', { q: 'ferritin' });
    expect(result.mode).toBe('words');
    expect(result.items).toHaveLength(1);
  });
});
