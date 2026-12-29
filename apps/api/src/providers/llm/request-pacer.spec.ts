import { RequestPacer } from './request-pacer';

it('starts no more calls in a minute than allowed, per model', async () => {
  let now = 0;
  const pacer = new RequestPacer(
    2,
    () => now,
    async (ms) => {
      now += ms;
    },
  );
  await pacer.turn('a');
  now = 10_000;
  await pacer.turn('a');
  await pacer.turn('b');
  expect(now).toBe(10_000);
  await pacer.turn('a');
  expect(now).toBe(60_000);
  await pacer.turn('a');
  expect(now).toBe(70_000);
});
