// Minimal OTLP/JSON trace decoding: flattens resourceSpans into plain span objects.
// Spec: https://opentelemetry.io/docs/specs/otlp/#json-protobuf-encoding

const KINDS = { 0: 'unspecified', 1: 'internal', 2: 'server', 3: 'client', 4: 'producer', 5: 'consumer' };
const KIND_NAMES = {
  SPAN_KIND_UNSPECIFIED: 'unspecified',
  SPAN_KIND_INTERNAL: 'internal',
  SPAN_KIND_SERVER: 'server',
  SPAN_KIND_CLIENT: 'client',
  SPAN_KIND_PRODUCER: 'producer',
  SPAN_KIND_CONSUMER: 'consumer',
};

/** Reads one OTLP AnyValue into a JS value. */
export function anyValue(v) {
  if (!v || typeof v !== 'object') return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('boolValue' in v) return v.boolValue;
  if ('intValue' in v) return Number(v.intValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(anyValue);
  if ('kvlistValue' in v) return attributes(v.kvlistValue.values);
  if ('bytesValue' in v) return v.bytesValue;
  return undefined;
}

/** Converts an OTLP KeyValue list into a plain object. */
export function attributes(list) {
  const out = {};
  for (const kv of list || []) out[kv.key] = anyValue(kv.value);
  return out;
}

const nanosToMs = (n) => (n == null ? 0 : Number(BigInt(n) / 1000000n));
const nanosToMsFloat = (start, end) =>
  start == null || end == null ? 0 : Number(BigInt(end) - BigInt(start)) / 1e6;

function kindOf(k) {
  if (typeof k === 'number') return KINDS[k] || 'unspecified';
  if (typeof k === 'string') return KIND_NAMES[k] || k.toLowerCase();
  return 'unspecified';
}

function statusOf(s) {
  const code = s?.code;
  if (code === 2 || code === 'STATUS_CODE_ERROR') return 'error';
  if (code === 1 || code === 'STATUS_CODE_OK') return 'ok';
  return 'unset';
}

/** Flattens an ExportTraceServiceRequest (JSON) into spans. */
export function flattenTraces(body) {
  const spans = [];
  for (const rs of body?.resourceSpans || []) {
    const resource = attributes(rs.resource?.attributes);
    for (const ss of rs.scopeSpans || rs.instrumentationLibrarySpans || []) {
      for (const s of ss.spans || []) {
        spans.push({
          traceId: s.traceId,
          spanId: s.spanId,
          parentSpanId: s.parentSpanId || '',
          name: s.name,
          kind: kindOf(s.kind),
          service: resource['service.name'] || '',
          startMs: nanosToMs(s.startTimeUnixNano),
          endMs: nanosToMs(s.endTimeUnixNano),
          durationMs: nanosToMsFloat(s.startTimeUnixNano, s.endTimeUnixNano),
          status: statusOf(s.status),
          attributes: attributes(s.attributes),
          resource,
          events: (s.events || []).map((e) => ({
            name: e.name,
            timeMs: nanosToMs(e.timeUnixNano),
            attributes: attributes(e.attributes),
          })),
        });
      }
    }
  }
  return spans;
}
