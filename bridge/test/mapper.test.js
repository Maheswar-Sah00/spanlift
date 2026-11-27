import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flattenTraces } from '../src/otlp.js';
import { Mapper, compileConfig } from '../src/mapper.js';

const cfg = compileConfig({
  experiments: [{ flag: 'checkout_v2' }],
  identity: ['feature_flag.context.id', 'user.id'],
  metrics: [
    { event: 'checkout.latency_ms', service: 'checkout', span: 'PlaceOrder$', kind: 'server', value: 'duration_ms' },
    { event: 'order.completed', service: 'checkout', span: 'PlaceOrder$', kind: 'server', when: 'ok', value: 1 },
    { event: 'order.failed', service: 'checkout', span: 'PlaceOrder$', kind: 'server', when: 'error', value: 1 },
    { event: 'order.revenue', service: 'checkout', span: 'PlaceOrder$', kind: 'server', when: 'ok', value: 'attribute:demo.order.amount' },
  ],
});

const ms = (n) => String(BigInt(Math.round(n * 1e6)));
const kv = (key, v) => ({ key, value: typeof v === 'number' ? { doubleValue: v } : { stringValue: v } });

function placeOrder({ trace = 'aa', user = 'u1', variant = 'v2', start = 1_000, dur = 250, error = false, amount = 42.5, flagEvent = true } = {}) {
  return {
    resourceSpans: [{
      resource: { attributes: [kv('service.name', 'checkout')] },
      scopeSpans: [{ spans: [{
        traceId: trace, spanId: 's1', name: 'oteldemo.CheckoutService/PlaceOrder', kind: 2,
        startTimeUnixNano: ms(start), endTimeUnixNano: ms(start + dur),
        status: { code: error ? 2 : 0 },
        attributes: [kv('user.id', user), kv('demo.order.amount', amount)],
        events: flagEvent ? [{
          name: 'feature_flag.evaluation', timeUnixNano: ms(start + 10),
          attributes: [kv('feature_flag.key', 'checkout_v2'), kv('feature_flag.result.value', variant), kv('feature_flag.provider.name', 'Flagsmith')],
        }] : [],
      }] }],
    }],
  };
}

test('an experiment flag evaluation becomes one $flag_exposure with the variant key', () => {
  const m = new Mapper(cfg, { now: () => 1 });
  const { events } = m.process(flattenTraces(placeOrder()));
  const exp = events.filter((e) => e.event === '$flag_exposure');
  assert.equal(exp.length, 1);
  assert.deepEqual(
    { feature_name: exp[0].feature_name, identifier: exp[0].identifier, value: exp[0].value, timestamp: exp[0].timestamp },
    { feature_name: 'checkout_v2', identifier: 'u1', value: 'v2', timestamp: 1010 },
  );
});

test('span outcomes become metric events after the exposure, for the same identity', () => {
  const m = new Mapper(cfg, { now: () => 1 });
  const { events } = m.process(flattenTraces(placeOrder({ dur: 312.5 })));
  const byName = Object.fromEntries(events.map((e) => [e.event, e]));
  assert.equal(byName["checkout.latency_ms"].value, 312.5);
  assert.equal(byName['order.completed'].value, 1);
  assert.equal(byName['order.revenue'].value, 42.5);
  assert.equal(byName['order.failed'], undefined);
  for (const e of events) assert.equal(e.identifier, 'u1');
  assert.ok(byName['checkout.latency_ms'].timestamp > byName.$flag_exposure.timestamp);
});

test('errors count as failures, not completions or revenue', () => {
  const m = new Mapper(cfg, { now: () => 1 });
  const names = m.process(flattenTraces(placeOrder({ error: true }))).events.map((e) => e.event);
  assert.ok(names.includes('order.failed'));
  assert.ok(!names.includes('order.completed'));
  assert.ok(!names.includes('order.revenue'));
});

test('flags that are not experiments are ignored', () => {
  const body = placeOrder();
  body.resourceSpans[0].scopeSpans[0].spans[0].events[0].attributes[0] = kv('feature_flag.key', 'paymentFailure');
  const { events } = new Mapper(cfg, { now: () => 1 }).process(flattenTraces(body));
  assert.equal(events.length, 0);
});

test('a span that arrives before its exposure waits, then is attributed', () => {
  let now = 1;
  const m = new Mapper(cfg, { now: () => now });
  const early = m.process(flattenTraces(placeOrder({ trace: 'bb', flagEvent: false })));
  assert.equal(early.events.length, 0);
  now = 2;
  const later = m.process(flattenTraces(placeOrder({ trace: 'bb', user: 'u9' })));
  const latency = later.events.filter((e) => e.event === 'checkout.latency_ms');
  assert.equal(latency.length, 2, 'both the waiting span and the new span are attributed');
  assert.ok(latency.every((e) => e.identifier === 'u9'));
});

test('one identity is exposed once even across many traces', () => {
  const m = new Mapper(cfg, { now: () => 1 });
  m.process(flattenTraces(placeOrder({ trace: 't1' })));
  const second = m.process(flattenTraces(placeOrder({ trace: 't2' })));
  assert.equal(second.events.filter((e) => e.event === '$flag_exposure').length, 0);
});

test('config rejects reserved names and bad values', () => {
  assert.throws(() => compileConfig({ experiments: [{ flag: 'x' }], metrics: [{ event: '$x', span: 'a' }] }), /reserved/);
  assert.throws(() => compileConfig({ experiments: [{ flag: 'x' }], metrics: [{ event: 'x', span: 'a', value: 'p99' }] }), /value must be/);
  assert.throws(() => compileConfig({ metrics: [] }), /at least one experiment/);
});

test('GenAI spans (OpenLLMetry, `chat <model>`) become AI metrics with zero bridge code, only config', () => {
  const ai = compileConfig({
    experiments: [{ flag: 'assistant_model' }],
    identity: ['feature_flag.context.id'],
    metrics: [
      { event: 'assistant.answer_ms', service: 'assistant', span: '^chat ', value: 'duration_ms' },
      { event: 'assistant.output_tokens', service: 'assistant', span: '^chat ', value: 'attribute:gen_ai.usage.output_tokens' },
      { event: 'assistant.correct', service: 'assistant', span: '^POST', kind: 'server', value: 'attribute:app.answer.correct' },
    ],
  });
  const kvi = (key, v) => ({ key, value: { intValue: String(v) } });
  const payload = {
    resourceSpans: [{
      resource: { attributes: [kv('service.name', 'assistant')] },
      scopeSpans: [{ spans: [
        { // HTTP server span: carries the flag evaluation (OpenFeature hook) and the app's own grade
          traceId: 'ai1', spanId: 'h1', name: 'POST', kind: 2, startTimeUnixNano: ms(5_000), endTimeUnixNano: ms(5_900), status: { code: 0 },
          attributes: [kvi('app.answer.correct', 0)],
          events: [{ name: 'feature_flag.evaluation', timeUnixNano: ms(5_001),
            attributes: [kv('feature_flag.key', 'assistant_model'), kv('feature_flag.result.value', 'v2'), kv('feature_flag.context.id', 'shopper-7')] }],
        },
        { // GenAI client span written by OpenLLMetry
          traceId: 'ai1', spanId: 'c1', parentSpanId: 'h1', name: 'chat qwen2.5:0.5b', kind: 3, startTimeUnixNano: ms(5_010), endTimeUnixNano: ms(5_850), status: { code: 0 },
          attributes: [kv('gen_ai.operation.name', 'chat'), kv('gen_ai.request.model', 'qwen2.5:0.5b'), kvi('gen_ai.usage.output_tokens', 17)],
          events: [],
        },
      ] }],
    }],
  };
  const { events } = new Mapper(ai, { now: () => 1 }).process(flattenTraces(payload));
  const by = Object.fromEntries(events.map((e) => [e.event, e]));
  assert.equal(by.$flag_exposure.value, 'v2');
  assert.equal(by.$flag_exposure.identifier, 'shopper-7');
  assert.equal(by['assistant.answer_ms'].value, 840);
  assert.equal(by['assistant.output_tokens'].value, 17);
  assert.equal(by['assistant.correct'].value, 0);
  for (const e of events) assert.equal(e.identifier, 'shopper-7');
});
