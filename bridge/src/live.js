// In-memory live view of what the bridge has seen, per flag and variant, for the
// Spanlift console. Flagsmith remains the source of truth for the verdict.

const KEEP_VALUES = 5000;
const FEED_SIZE = 120;

function quantile(sorted, q) {
  if (!sorted.length) return null;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[i];
}

export class LiveView {
  constructor() {
    this.startedAt = Date.now();
    this.spans = 0;
    this.flags = new Map(); // flag -> Map(variant -> bucket)
    this.feed = [];
  }

  #bucket(flag, variant) {
    if (!this.flags.has(flag)) this.flags.set(flag, new Map());
    const variants = this.flags.get(flag);
    if (!variants.has(variant)) variants.set(variant, { exposures: 0, metrics: new Map() });
    return variants.get(variant);
  }

  observe(spanCount, observations) {
    this.spans += spanCount;
    for (const o of observations) {
      const b = this.#bucket(o.flag, o.variant);
      if (o.type === 'exposure') b.exposures++;
      else {
        if (!b.metrics.has(o.event)) b.metrics.set(o.event, { n: 0, sum: 0, values: [] });
        const m = b.metrics.get(o.event);
        m.n++;
        m.sum += o.value;
        m.values.push(o.value);
        if (m.values.length > KEEP_VALUES) m.values.shift();
      }
      this.feed.push(o);
    }
    if (this.feed.length > FEED_SIZE) this.feed.splice(0, this.feed.length - FEED_SIZE);
  }

  snapshot(sinkStats) {
    const flags = {};
    for (const [flag, variants] of this.flags) {
      flags[flag] = {};
      for (const [variant, b] of variants) {
        const metrics = {};
        for (const [event, m] of b.metrics) {
          const sorted = [...m.values].sort((x, y) => x - y);
          metrics[event] = {
            n: m.n,
            sum: Math.round(m.sum * 100) / 100,
            mean: m.n ? Math.round((m.sum / m.n) * 100) / 100 : null,
            p50: quantile(sorted, 0.5),
            p95: quantile(sorted, 0.95),
            p99: quantile(sorted, 0.99),
          };
        }
        flags[flag][variant] = { exposures: b.exposures, metrics };
      }
    }
    // Shared-bin histograms per flag+metric so variants can be overlaid. The range
    // covers the body of the distribution (1.5 x the larger p90); slower values are
    // counted as `over` instead of piling into the last bin.
    const BINS = 30;
    for (const [flag, variants] of this.flags) {
      const events = new Set([...variants.values()].flatMap((b) => [...b.metrics.keys()]));
      for (const event of events) {
        let hi = 0;
        for (const b of variants.values()) {
          const m = b.metrics.get(event);
          if (m?.values.length) hi = Math.max(hi, quantile([...m.values].sort((x, y) => x - y), 0.9) || 0);
        }
        if (!(hi > 1)) continue; // occurrence-style metrics (all 1s) get no histogram
        const width = (hi * 1.5) / BINS;
        for (const [variant, b] of variants) {
          const m = b.metrics.get(event);
          if (!m) continue;
          const counts = new Array(BINS).fill(0);
          let over = 0;
          for (const v of m.values) {
            const i = Math.floor(v / width);
            if (i >= BINS) over++; else counts[i]++;
          }
          flags[flag][variant].metrics[event].hist = { width: Math.round(width * 100) / 100, counts, over, total: m.values.length };
        }
      }
    }
    return {
      startedAt: this.startedAt,
      now: Date.now(),
      spans: this.spans,
      trackingLinesAdded: 0,
      sink: sinkStats,
      flags,
      feed: this.feed.slice(-40),
    };
  }
}
