import { toTeam } from './router';

it('keeps known specialists only, each once, at most three', () => {
  const pick = (...ids: string[]) =>
    toTeam({
      parts: [],
      specialists: ids.map((id) => ({ id, task: ` ${id} ` })),
      urgent: false,
    }).map(({ specialist }) => specialist.id);
  expect(pick('surgeon', 'gp', 'gp', 'physio')).toEqual(['gp', 'physio']);
  expect(pick('gp', 'physio', 'dietitian', 'pharmacist')).toHaveLength(3);
  expect(pick('nobody')).toEqual([]);
});

it('does not lose a specialist named only for a part of the question', () => {
  const team = toTeam({
    parts: [
      { asks: 'labor', specialist: 'lab_analyst' },
      { asks: 'étrend', specialist: 'dietitian' },
    ],
    specialists: [{ id: 'lab_analyst', task: 'minden' }],
    urgent: false,
  });
  expect(team.map(({ specialist, task }) => [specialist.id, task])).toEqual([
    ['lab_analyst', 'minden'],
    ['dietitian', 'étrend'],
  ]);
});
