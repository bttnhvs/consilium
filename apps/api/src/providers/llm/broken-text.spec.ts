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
