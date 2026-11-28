// spanlift init: write a commented starter spanlift.yaml into the current directory.

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const TEMPLATE = `# spanlift.yaml: which feature flags are experiments, and which spans become metrics.
# Spanlift reads the OpenTelemetry traces your services already send and turns them
# into Flagsmith Experimentation events. Nothing here touches application code.
#
#   Run it:   FLAGSMITH_ENV_KEY=<server-side key> spanlift bridge --config spanlift.yaml
#   Then point your OpenTelemetry Collector's otlphttp exporter (encoding: json)
#   at http://<bridge>:4318.
#
# Every metric event below must also exist as a metric in Flagsmith, with the same
# event name, before Flagsmith will judge it.

# 1. Experiments: flags whose evaluations become Flagsmith "$flag_exposure" events.
#    The OpenFeature traces hook records a "feature_flag.evaluation" span event each
#    time a flag is evaluated; that becomes the exposure for the identity.
experiments:
  - flag: checkout_v2          # the Flagsmith feature name

# 2. Identity: the span attribute that holds the experiment identity, first match
#    wins. It must be the identifier you pass to Flagsmith when evaluating the flag.
identity:
  - feature_flag.context.id    # the OpenFeature targeting key (recommended)
  - user.id
  - session.id

# 3. Metrics: spans that become Flagsmith metric events for the identity that was
#    exposed in the same trace.
#
#   event:    Flagsmith metric event name (names starting with $ are reserved)
#   service:  the span's service.name (optional)
#   span:     regular expression matched against the span name
#   kind:     server | client | internal | producer | consumer (optional)
#   when:     any (default) | ok | error
#   value:    duration_ms | 1 | attribute:<span attribute>
metrics:
  # How long checkout takes. Make it a guardrail in Flagsmith: "should not increase".
  - event: checkout.latency_ms
    service: checkout
    span: "PlaceOrder$"
    kind: server
    value: duration_ms

  # One per successful checkout.
  - event: order.completed
    service: checkout
    span: "PlaceOrder$"
    kind: server
    when: ok
    value: 1

  # One per failed checkout.
  - event: order.failed
    service: checkout
    span: "PlaceOrder$"
    kind: server
    when: error
    value: 1

  # A number the span already carries, such as the order total.
  - event: order.revenue
    service: checkout
    span: "PlaceOrder$"
    kind: server
    when: ok
    value: attribute:app.order.amount

  # AI calls: standard OpenTelemetry GenAI spans (OpenLLMetry and others) are named
  # "chat <model>" and carry token counts. Uncomment to measure a model experiment.
  # - event: assistant.answer_ms
  #   service: assistant
  #   span: "^chat "
  #   value: duration_ms
  #
  # - event: assistant.output_tokens
  #   service: assistant
  #   span: "^chat "
  #   value: attribute:gen_ai.usage.output_tokens
`;

export function runInit(argv, { cwd = process.cwd(), stdout = process.stdout, stderr = process.stderr } = {}) {
  if (argv.length) throw Object.assign(new Error(`spanlift init takes no arguments (got ${argv.join(' ')})`), { usage: true });
  const file = resolve(cwd, 'spanlift.yaml');
  try {
    writeFileSync(file, TEMPLATE, { flag: 'wx' }); // wx: fail if it exists, never overwrite
  } catch (err) {
    if (err.code === 'EEXIST') {
      stderr.write(`${file} already exists; leaving it as it is.\n`);
      return 1;
    }
    throw err;
  }
  stdout.write(`Wrote ${file}\n\nNext:\n  1. List your experiment flag and the spans to measure in it.\n  2. Create the same metric events in Flagsmith.\n  3. FLAGSMITH_ENV_KEY=<server-side key> spanlift bridge --config spanlift.yaml\n`);
  return 0;
}
