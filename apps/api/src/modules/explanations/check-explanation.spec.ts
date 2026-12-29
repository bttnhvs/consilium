import { checkExplanation } from './check-explanation';

const TEXT = '| Ferritin | 11 L | µg/l | 15–150 |\n\nDg.: **Vashiány**';

describe('checkExplanation', () => {
  it('keeps what the document supports', () => {
    const explanation = {
      paragraphs: ['A ferritin 11 µg/l, a 15–150 µg/l tartomány alatt.'],
      terms: [{ term: 'ferritin', meaning: 'Vasraktározó fehérje.' }],
    };
    expect(checkExplanation(explanation, TEXT)).toEqual({
      explanation,
      problems: [],
    });
  });

  it('leaves out invented values, advice and foreign terms', () => {
    const { explanation, problems } = checkExplanation(
      {
        paragraphs: [
          'A ferritin 12 µg/l.',
          'Szedj vasat.',
          'Ez egy laborlelet.',
        ],
        terms: [{ term: 'troponin', meaning: 'Szívizomfehérje.' }],
      },
      TEXT,
    );
    expect(explanation).toEqual({
      paragraphs: ['Ez egy laborlelet.'],
      terms: [],
    });
    expect(problems).toHaveLength(2);
  });
});
