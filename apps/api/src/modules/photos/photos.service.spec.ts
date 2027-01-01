import sharp from 'sharp';
import type { Clock } from '../../common/clock';
import type { AppConfig } from '../../config/config.module';
import type { StorageProvider } from '../../providers/storage/storage.provider';
import type { PhotosRepository } from './photos.repository';
import { PhotosService } from './photos.service';

const row = {
  id: '2b1a7c9e-6c1e-4a0e-9a5b-0c9d8e7f6a5b',
  userId: 'u',
  seriesId: 's',
  takenOn: '2026-11-08',
  note: null,
  storageKey: 'full-key',
  thumbKey: 'thumb-key',
};

function setup(now = new Date('2026-11-18T10:00:00Z')) {
  const clock = { now: () => now };
  const repository = {
    find: vi.fn(async (userId: string) => (userId === 'u' ? row : undefined)),
    findSeries: vi.fn(async (userId: string) =>
      userId === 'u' ? { id: 's', title: 'Heg', bodyArea: 'kéz' } : undefined,
    ),
    photos: vi.fn(async () => [row]),
    add: vi.fn(async () => 's'),
    delete: vi.fn(async () => undefined),
  };
  const storage = {
    put: vi.fn(async () => undefined),
    get: vi.fn(async (key: string) => Buffer.from(key)),
    delete: vi.fn(async () => undefined),
  };
  const service = new PhotosService(
    repository as unknown as PhotosRepository,
    storage as unknown as StorageProvider,
    clock as Clock,
    { FILE_URL_SECRET: 'x'.repeat(40) } as AppConfig,
  );
  return { service, repository, storage, clock };
}

const jpeg = () =>
  sharp({ create: { width: 20, height: 20, channels: 3, background: '#aaa' } })
    .jpeg()
    .toBuffer();

const tokenOf = (url = '') =>
  new URL(url, 'http://localhost').searchParams.get('token') ?? '';

describe('PhotosService', () => {
  it('serves a picture only with its own, unexpired link', async () => {
    const { service, clock } = setup();
    const { photos } = await service.get('u', 's');
    const token = tokenOf(photos[0]?.thumbUrl);
    expect(String(await service.content(row.id, 'thumb', token))).toBe(
      'thumb-key',
    );
    const gone = { status: 404 };
    await expect(service.content('other', 'full', token)).rejects.toMatchObject(
      gone,
    );
    await expect(service.content(row.id, 'full', '')).rejects.toMatchObject(
      gone,
    );
    clock.now = () => new Date('2026-11-18T10:06:00Z');
    await expect(service.content(row.id, 'full', token)).rejects.toMatchObject(
      gone,
    );
  });

  it("does not add to someone else's series", async () => {
    const { service, storage } = setup();
    await expect(
      service.add('other', await jpeg(), {
        seriesId: 's',
        takenOn: '2026-11-08',
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('leaves no file behind when saving fails', async () => {
    const { service, storage, repository } = setup();
    repository.add.mockRejectedValue(new Error('db'));
    await expect(
      service.add('u', await jpeg(), { seriesId: 's', takenOn: '2026-11-08' }),
    ).rejects.toThrow('db');
    expect(storage.delete).toHaveBeenCalledTimes(2);
  });

  it('deletes both files of a photo', async () => {
    const { service, storage } = setup();
    await service.delete('u', row.id);
    expect(storage.delete.mock.calls.flat()).toEqual(['full-key', 'thumb-key']);
  });
});
