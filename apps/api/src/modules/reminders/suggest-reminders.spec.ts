import { reminderDismissSchema } from '@consilium/shared';
import { suggestReminders } from './suggest-reminders';

const source = (
  dueDate: string | null,
  confidence: 'high' | 'low' = 'high',
) => ({
  documentId: '7f0c1f0e-5a53-4b57-9a29-0d5f0b9a1c11',
  documentTitle: 'Laborlelet',
  followUps: [
    { text: 'Kontroll vérvétel 3 hónap múlva.', dueDate, page: 2, confidence },
  ],
});
const today = '2026-11-18';

describe('suggestReminders', () => {
  it('offers a check-up of a document until it is answered', () => {
    const [offer] = suggestReminders([source('2027-01-14')], [], today);
    expect(offer).toMatchObject({
      title: 'Kontroll vérvétel 3 hónap múlva',
      dueOn: '2027-01-14',
      page: 2,
    });
    const key = offer?.key ?? '';
    expect(reminderDismissSchema.safeParse({ key }).success).toBe(true);
    // The key must not carry document text.
    expect(key).not.toMatch(/kontroll/i);
    expect(suggestReminders([source('2027-01-14')], [key], today)).toEqual([]);
  });

  it('leaves out past, undated and uncertain ones', () => {
    expect(
      suggestReminders(
        [source('2026-11-17'), source(null), source('2027-01-14', 'low')],
        [],
        today,
      ),
    ).toEqual([]);
  });
});
