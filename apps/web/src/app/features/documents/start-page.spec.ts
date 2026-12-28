import { startPage } from './start-page';

describe('startPage', () => {
  it('reads a page number and ignores anything else', () => {
    expect(startPage('3')).toBe(3);
    for (const bad of [null, '', '0', '-1', '2.5', 'x', '99999']) {
      expect(startPage(bad)).toBe(1);
    }
  });
});
