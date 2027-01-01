import type { RehabDto } from '@consilium/shared';
import type { DocumentPagesRepository } from '../../modules/documents/document-pages.repository';
import type { LabsService } from '../../modules/labs/labs.service';
import type { MeasurementsService } from '../../modules/measurements/measurements.service';
import type { PhotosRepository } from '../../modules/photos/photos.repository';
import type { RehabService } from '../../modules/rehab/rehab.service';
import type { SearchService } from '../../modules/search/search.service';
import type { SymptomsRepository } from '../../modules/symptoms/symptoms.repository';
import { AgentTools, type ToolContext } from './agent-tools';

const names = ['get_symptoms', 'get_photos', 'get_rehab_plan'] as const;

function setup() {
  const symptoms = {
    list: vi.fn(async () => [
      {
        id: 's',
        date: '2026-12-20',
        text: 'Kitalált hőemelkedés, 37,8 °C',
        severity: 'mild',
        tags: [],
      },
    ]),
  };
  const photos = {
    series: vi.fn(async () => [
      { id: 'a', title: 'Anyajegy', bodyArea: 'bal vállamon' },
    ]),
    photos: vi.fn(async () => [
      {
        id: 'photo-id',
        userId: 'u',
        seriesId: 'a',
        takenOn: '2026-11-08',
        note: 'nem viszket',
        storageKey: 'users/u/photos/photo-id/full.jpg',
        thumbKey: 'users/u/photos/photo-id/thumb.jpg',
      },
    ]),
  };
  const nothing: RehabDto = { today: '2026-12-28', current: null, closed: [] };
  const rehab = { get: vi.fn(async () => nothing) };
  const tools = new AgentTools(
    {} as SearchService,
    {} as LabsService,
    {} as DocumentPagesRepository,
    {} as MeasurementsService,
    symptoms as unknown as SymptomsRepository,
    photos as unknown as PhotosRepository,
    rehab as unknown as RehabService,
  );
  const context: ToolContext = {
    userId: 'u',
    locale: 'hu',
    documents: new Map(),
    medications: [],
    now: new Date('2026-12-28T10:00:00Z'),
    series: new Map(),
    entered: [],
    onStep: () => undefined,
  };
  return { tools, context, symptoms, rehab };
}

describe('diary tools', () => {
  it('reads the diary of the asking user for the asked days', async () => {
    const { tools, context, symptoms } = setup();
    // An id from the model is not even looked at.
    await tools.run(names, context, 'get_symptoms', { days: 7, userId: 'x' });
    expect(symptoms.list).toHaveBeenCalledWith('u', '2026-12-21');
    // The answer may then repeat the value without a document.
    expect(context.entered).toEqual(['Kitalált hőemelkedés, 37,8 °C']);
  });

  it('gives no picture, and nothing that leads to one', async () => {
    const { tools, context } = setup();
    const result = await tools.run(names, context, 'get_photos', {});
    expect(result).toEqual({
      series: [
        {
          title: 'Anyajegy',
          bodyArea: 'bal vállamon',
          photos: [{ date: '2026-11-08', note: 'nem viszket' }],
        },
      ],
    });
  });

  it('says when there is no plan, and refuses a tool not allowed', async () => {
    const { tools, context, rehab } = setup();
    const result = await tools.run(names, context, 'get_rehab_plan', {});
    expect(result['note']).toContain('entered nothing');
    expect(rehab.get).toHaveBeenCalledWith('u');
    expect(
      await tools.run(['get_symptoms'], context, 'get_photos', {}),
    ).toEqual({ error: 'unknown tool' });
  });
});
