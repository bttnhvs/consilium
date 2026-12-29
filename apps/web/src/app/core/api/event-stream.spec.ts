import { EventStreamParser } from './event-stream';

describe('EventStreamParser', () => {
  it('puts events cut into pieces back together', () => {
    const parser = new EventStreamParser();
    expect(parser.push('data: {"a"')).toEqual([]);
    expect(parser.push(':1}\n\ndata: {"b":2}\n')).toEqual(['{"a":1}']);
    expect(parser.push('\n: ping\n\n')).toEqual(['{"b":2}']);
  });
});
