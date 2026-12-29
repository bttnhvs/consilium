import { classifySelection, move } from './upload-selection';

const file = (name: string, type: string, size = 1000) =>
  // Only says how big it is: 26 real megabytes time out on a slow machine.
  Object.defineProperty(new File([], name, { type }), 'size', { value: size });

describe('classifySelection', () => {
  it('accepts one PDF', () => {
    expect(classifySelection([file('lelet.pdf', 'application/pdf')]).kind).toBe(
      'pdf',
    );
  });

  it('accepts photos, including HEIC without a MIME type', () => {
    const result = classifySelection([
      file('IMG_1.jpg', 'image/jpeg'),
      file('IMG_2.HEIC', ''),
    ]);
    expect(result.kind).toBe('photos');
  });

  it('rejects mixing a PDF with photos, or several PDFs', () => {
    expect(
      classifySelection([
        file('a.pdf', 'application/pdf'),
        file('b.jpg', 'image/jpeg'),
      ]),
    ).toMatchObject({ kind: 'invalid', messageKey: 'documents.toast.mixed' });
    expect(
      classifySelection([
        file('a.pdf', 'application/pdf'),
        file('b.pdf', 'application/pdf'),
      ]),
    ).toMatchObject({ messageKey: 'documents.toast.mixed' });
  });

  it('names the file that is over 25 MB', () => {
    const big = file('nagy.pdf', 'application/pdf', 26 * 1024 * 1024);
    expect(classifySelection([big])).toEqual({
      kind: 'invalid',
      messageKey: 'documents.toast.tooLarge',
      params: { name: 'nagy.pdf' },
    });
  });

  it('rejects other types and more than 20 photos', () => {
    expect(
      classifySelection([file('x.docx', 'application/msword')]),
    ).toMatchObject({
      messageKey: 'documents.toast.unsupported',
    });
    const many = Array.from({ length: 21 }, (_, i) =>
      file(`p${i}.jpg`, 'image/jpeg'),
    );
    expect(classifySelection(many)).toMatchObject({
      messageKey: 'documents.toast.tooManyPhotos',
    });
  });
});

describe('move', () => {
  it('reorders without mutating', () => {
    const pages = ['a', 'b', 'c'];
    expect(move(pages, 2, 0)).toEqual(['c', 'a', 'b']);
    expect(pages).toEqual(['a', 'b', 'c']);
  });

  it('ignores moves past either end', () => {
    expect(move(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(move(['a', 'b'], 1, 2)).toEqual(['a', 'b']);
  });
});
