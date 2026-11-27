// Turns spans into Flagsmith Experimentation events.
//
//  - A `feature_flag.evaluation` span event (OpenTelemetry semantic conventions,
//    written by the OpenFeature traces hook) for an experiment flag becomes a
//    `$flag_exposure` event for that identity.
//  - Spans matching a metric rule become metric events for the identity that was
//    exposed in the same trace. Spans that arrive before their trace's exposure
//    wait briefly in a pending queue.

export const FLAG_EVENT_NAMES = new Set(['feature_flag.evaluation', 'feature_flag']);
const PENDING_TTL_MS = 30_000;
const TRACE_TTL_MS = 15 * 60_000;
const MAX_TRACES = 50_000;

/** Validates and normalises a parsed spanlift.yaml. Throws on mistakes. */
export function compileConfig(raw) {
  const experiments = new Set((raw?.experiments || []).map((e) => e.flag).filter(Boolean));
  if (experiments.size === 0) throw new Error('spanlift.yaml: list at least one experiment flag');
  const identity = raw.identity?.length ? raw.identity : ['feature_flag.context.id', 'user.id', 'session.id'];
  const metrics = (raw.metrics || []).map((m, i) => {
    if (!m.event || !m.span) throw new Error(`spanlift.yaml: metric #${i + 1} needs "event" and "span"`);
    if (m.event.startsWith('$')) throw new Error(`spanlift.yaml: "${m.event}" — names starting with $ are reserved by Flagsmith`);
    const value = m.value ?? 1;
    if (!(value === 'duration_ms' || value === 1 || String(value).startsWith('attribute:'))) {
      throw new Error(`spanlift.yaml: metric "${m.event}" value must be duration_ms, 1 or attribute:<key>`);
    }
    return {
      event: m.event,
      service: m.service || null,
      span: new RegExp(m.span),
      kind: m.kind || null,
      when: m.when || 'any',
      value,
    };
  });
  return { experiments, identity, metrics };
}

function flagAttr(attrs, ...keys) {
  for (const k of keys) if (attrs[k] !== undefined && attrs[k] !== '') return attrs[k];
  return undefined;
}

function identityOf(cfg, eventAttrs, span) {
  for (const key of cfg.identity) {
    const v = eventAttrs[key] ?? span.attributes[key] ?? span.resource[key];
    if (v !== undefined && v !== '') return String(v);
  }
  return undefined;
}

function metricValue(rule, span) {
  if (rule.value === 'duration_ms') return Math.round(span.durationMs * 100) / 100;
  if (rule.value === 1) return 1;
  const v = span.attributes[rule.value.slice('attribute:'.length)];
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function matches(rule, span) {
  if (rule.service && rule.service !== span.service) return false;
  if (rule.kind && rule.kind !== span.kind) return false;
  if (rule.when === 'ok' && span.status === 'error') return false;
  if (rule.when === 'error' && span.status !== 'error') return false;
  return rule.span.test(span.name) || rule.span.test(String(span.attributes.original_span_name || ''));
}

export class Mapper {
  constructor(cfg, { now = () => Date.now() } = {}) {
    this.cfg = cfg;
    this.now = now;
    this.traces = new Map(); // traceId -> { identifier, variant, flag, at }
    this.exposed = new Map(); // `${flag}|${identifier}` -> variant
    this.pending = []; // { span, rule, since }
  }

  /** Returns { events, observations } for a batch of spans. */
  process(spans) {
    const events = [];
    const observations = [];
    const now = this.now();

    // 1. Exposures first, so metrics in the same batch can find their identity.
    for (const span of spans) {
      for (const ev of span.events) {
        if (!FLAG_EVENT_NAMES.has(ev.name)) continue;
        const a = ev.attributes;
        const flag = flagAttr(a, 'feature_flag.key');
        if (!flag || !this.cfg.experiments.has(flag)) continue;
        const raw = flagAttr(a, 'feature_flag.result.variant', 'feature_flag.variant', 'feature_flag.result.value');
        const identifier = identityOf(this.cfg, a, span);
        if (raw === undefined || !identifier) continue;
        const variant = String(raw);
        this.traces.set(span.traceId, { identifier, variant, flag, at: now });
        const key = `${flag}|${identifier}`;
        if (!this.exposed.has(key)) {
          this.exposed.set(key, variant);
          events.push({
            event: '$flag_exposure',
            feature_name: flag,
            identifier,
            value: variant,
            timestamp: ev.timeMs || span.startMs,
            metadata: { source: 'spanlift', trace_id: span.traceId },
          });
          observations.push({ type: 'exposure', flag, identifier, variant, traceId: span.traceId, at: ev.timeMs || span.startMs });
        }
      }
    }

    // 2. Metrics: new spans plus any still waiting for their exposure.
    const candidates = [];
    for (const span of spans) {
      for (const rule of this.cfg.metrics) if (matches(rule, span)) candidates.push({ span, rule, since: now });
    }
    const stillPending = [];
    for (const item of [...this.pending, ...candidates]) {
      const t = this.traces.get(item.span.traceId);
      if (!t) {
        if (now - item.since < PENDING_TTL_MS) stillPending.push(item);
        continue;
      }
      const value = metricValue(item.rule, item.span);
      if (value === undefined) continue;
      events.push({
        event: item.rule.event,
        identifier: t.identifier,
        value,
        timestamp: Math.max(item.span.endMs, item.span.startMs),
        metadata: { source: 'spanlift', trace_id: item.span.traceId, span: item.span.name },
      });
      observations.push({
        type: 'metric', event: item.rule.event, value, flag: t.flag, variant: t.variant,
        identifier: t.identifier, traceId: item.span.traceId, status: item.span.status, at: item.span.endMs,
      });
    }
    this.pending = stillPending;
    this.#evict(now);
    return { events, observations };
  }

  #evict(now) {
    if (this.traces.size < MAX_TRACES && now % 50 !== 0) return;
    for (const [id, t] of this.traces) if (now - t.at > TRACE_TTL_MS) this.traces.delete(id);
    while (this.traces.size > MAX_TRACES) this.traces.delete(this.traces.keys().next().value);
    while (this.exposed.size > MAX_TRACES * 4) this.exposed.delete(this.exposed.keys().next().value);
  }
}
