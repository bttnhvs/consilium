import sharp from 'sharp';
import { preparePhoto } from './prepare-photo';

/** A generated image with a made-up place in its EXIF data. */
const photo = () =>
  sharp({
    create: { width: 900, height: 600, channels: 3, background: '#e7c3a6' },
  })
    .withExif({
      IFD0: { Make: 'Kitalalt Telefon' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '47/1 30/1 0/1' },
    })
    .jpeg()
    .toBuffer();

describe('preparePhoto', () => {
  it('leaves out the place and the phone', async () => {
    const original = await photo();
    expect((await sharp(original).metadata()).exif).toBeDefined();
    const prepared = await preparePhoto(original);
    for (const image of [prepared?.full, prepared?.thumb]) {
      const metadata = await sharp(image).metadata();
      expect(metadata.exif).toBeUndefined();
      expect(metadata.format).toBe('jpeg');
      expect(image?.includes('Kitalalt Telefon')).toBe(false);
    }
  });

  it('makes a square small one', async () => {
    const prepared = await preparePhoto(await photo());
    const { width, height } = await sharp(prepared?.thumb).metadata();
    expect([width, height]).toEqual([480, 480]);
  });

  it('refuses what is not a photo', async () => {
    expect(await preparePhoto(Buffer.from('%PDF-1.4 ...'))).toBeNull();
    const broken = (await photo()).subarray(0, 200);
    expect(await preparePhoto(broken)).toBeNull();
  });
});
