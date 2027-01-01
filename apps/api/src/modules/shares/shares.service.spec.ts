import type { Clock } from '../../common/clock';
import type { NewShareLinkRow, ShareLinkRow } from '../../db/schema';
import type { DocumentsService } from '../documents/documents.service';
import type { SharesRepository } from './shares.repository';
import { SharesService, stateOf } from './shares.service';

const OWNER = 'owner';
const LAB = '11111111-1111-4111-8111-111111111111';
const NOTE = '22222222-2222-4222-8222-222222222222';
const SECRET = '33333333-3333-4333-8333-333333333333';
const NOW = new Date('2027-01-02T10:00:00Z');

function setup() {
  const rows: ShareLinkRow[] = [];
  let existing = [LAB, NOTE, SECRET];
  let now = NOW;
  const doc = (id: string) => ({
    id,
    title: `Kitalált ${id[0]}`,
    docType: null,
    documentDate: null,
    institution: null,
  });
  const repository: Partial<SharesRepository> = {
    documents: async (userId, ids) =>
      userId === OWNER
        ? existing.filter((id) => ids.includes(id)).map(doc)
        : [],
    insert: async (values: NewShareLinkRow) => {
      rows.push({
        id: `share-${rows.length}`,
        label: null,
        revokedAt: null,
        openedCount: 0,
        lastOpenedAt: null,
        createdAt: now,
        updatedAt: now,
        ...values,
      });
    },
    findLive: async (hash, at) =>
      rows.find((row) => row.tokenHash === hash && stateOf(row, at) === 'live'),
    countOpening: async (_userId, id) => {
      const row = rows.find((candidate) => candidate.id === id);
      if (row) row.openedCount++;
    },
  };
  const fileLink = vi.fn(async (userId: string, id: string) => ({
    url: `/${userId}/${id}`,
    expiresAt: '',
  }));
  const service = new SharesService(
    repository as SharesRepository,
    { fileLink } as unknown as DocumentsService,
    { now: () => now } as Clock,
  );
  return {
    service,
    rows,
    at: (date: string) => (now = new Date(date)),
    deleteAll: () => (existing = []),
  };
}

const input = { documentIds: [LAB, NOTE], days: 7, label: null } as const;
const create = (service: SharesService) =>
  service.create(OWNER, { ...input, documentIds: [...input.documentIds] });

describe('SharesService', () => {
  it('stores no token, and opens with it', async () => {
    const { service, rows } = setup();
    const { token, expiresAt } = await create(service);
    expect(token.length).toBeGreaterThanOrEqual(43);
    expect(JSON.stringify(rows)).not.toContain(token);
    expect(expiresAt).toBe('2027-01-09T10:00:00.000Z');
    const shared = await service.open(token);
    expect(shared.documents.map(({ id }) => id)).toEqual([LAB, NOTE]);
    expect(rows[0]?.openedCount).toBe(1);
  });

  it('refuses documents of somebody else', async () => {
    const { service, rows } = setup();
    await expect(
      service.create('stranger', { ...input, documentIds: [LAB] }),
    ).rejects.toMatchObject({ status: 404 });
    expect(rows).toHaveLength(0);
  });

  it('gives a file only of a shared document', async () => {
    const { service } = setup();
    const { token } = await create(service);
    await expect(service.file(token, LAB)).resolves.toMatchObject({
      url: `/${OWNER}/${LAB}`,
    });
    await expect(service.file(token, SECRET)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('answers the same for expired, revoked, emptied and unknown', async () => {
    const { service, rows, at, deleteAll } = setup();
    const { token } = await create(service);
    const answer = (t = token) =>
      service.open(t).then(
        () => 'open',
        (error: { body: unknown }) => JSON.stringify(error.body),
      );
    const unknown = await answer('unknown');
    at('2027-01-09T10:00:00Z');
    expect(await answer()).toBe(unknown);
    at('2027-01-03T10:00:00Z');
    expect(await answer()).toBe('open');
    const [row] = rows;
    if (row) row.revokedAt = NOW;
    expect(await answer()).toBe(unknown);
    if (row) row.revokedAt = null;
    deleteAll();
    expect(await answer()).toBe(unknown);
  });
});
