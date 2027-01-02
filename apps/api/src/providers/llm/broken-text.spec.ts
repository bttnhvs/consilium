import { hasBroken, markBroken } from './broken-text';

it('makes an invisible character visible, wherever it is', () => {
  const marked = markBroken({
    lead: null,
    findings: [{ text: 'A ferritin 9 \u0095g/l.', refs: [1] }],
  });
  expect(marked).toEqual({
    lead: null,
    findings: [{ text: 'A ferritin 9 \u{fffd}g/l.', refs: [1] }],
  });
  expect(hasBroken(marked)).toBe(true);
});

it('leaves good text alone', () => {
  const text = 'Ferritin:\t9 µg/l, 9 μg/l\nűrhajó – 5 °C';
  expect(markBroken(text)).toBe(text);
  expect(hasBroken([text, null, 3])).toBe(false);
});

it('marks letters of another script inside a word', () => {
  expect(markBroken('az átlagos lépésszámadのだがid 4221 volt')).toBe(
    'az átlagos lépésszámad\u{fffd}id 4221 volt',
  );
  // A Cyrillic а that looks like ours.
  expect(markBroken('\u0430lvás')).toBe('\u{fffd}lvás');
});

it('keeps another script that stands on its own, and Greek letters', () => {
  const text = 'Диагноз: здоров (egészséges), CRP 血液, β-blokkoló, TNFα, μmol';
  expect(markBroken(text)).toBe(text);
});
