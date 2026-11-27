import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FlagsmithSink } from '../src/sink.js';

test('events survive a Flagsmith outage: kept in the queue, delivered once it is back', async () => {
  let down = true;
  const delivered = [];
  const fake = async (url, init) => {
    if (down) throw new Error('fetch failed');
    const { events } = JSON.parse(init.body);
    delivered.push(...events);
    return { ok: true, status: 202, json: async () => ({ accepted: events.length, rejected: [] }) };
  };
  const sink = new FlagsmithSink({ url: 'http://fs/api/v1/events', environmentKey: 'k', flushMs: 0, backoffMs: 1, fetchImpl: fake, log: { warn() {} } });
  sink.push([{ event: 'a', identifier: 'u1' }, { event: 'b', identifier: 'u2' }]);
  await sink.flush();
  assert.equal(delivered.length, 0);
  assert.equal(sink.stats.queued, 2, 'nothing dropped while Flagsmith is down');
  assert.equal(sink.stats.sent, 0);
  down = false;
  sink.push([{ event: 'c', identifier: 'u3' }]);
  await sink.flush();
  assert.deepEqual(delivered.map((e) => e.event), ['a', 'b', 'c'], 'delivered in order');
  assert.equal(sink.stats.accepted, 3);
  assert.equal(sink.stats.queued, 0);
});
