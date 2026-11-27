// Batches events to Flagsmith's events API (POST <api>/v1/events), the same
// endpoint and body the Flagsmith SDKs use.

const MAX_BATCH = 500; // well under the 2 MiB body limit
const MAX_QUEUE = 100_000; // events kept while Flagsmith is unreachable (oldest dropped beyond this)
const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);

export class FlagsmithSink {
  constructor({ url, environmentKey, flushMs = 2000, backoffMs = 500, fetchImpl = fetch, log = console }) {
    this.backoffMs = backoffMs;
    if (!url || !environmentKey) throw new Error('FLAGSMITH_EVENTS_URL and FLAGSMITH_ENV_KEY are required');
    this.url = url;
    this.key = environmentKey;
    this.fetch = fetchImpl;
    this.log = log;
    this.queue = [];
    this.stats = { sent: 0, accepted: 0, rejected: 0, failedBatches: 0, queued: 0, dropped: 0, lastError: null, lastFlushAt: null };
    this.timer = flushMs > 0 ? setInterval(() => this.flush(), flushMs) : null;
    this.timer?.unref?.();
  }

  push(events) {
    this.queue.push(...events);
    this.#cap();
    if (this.queue.length >= MAX_BATCH) void this.flush();
  }

  #cap() {
    const over = this.queue.length - MAX_QUEUE;
    if (over > 0) { this.queue.splice(0, over); this.stats.dropped += over; }
    this.stats.queued = this.queue.length;
  }

  async flush() {
    if (this.flushing || this.queue.length === 0) return;
    this.flushing = true;
    try {
      while (this.queue.length) {
        const batch = this.queue.splice(0, MAX_BATCH);
        if (!(await this.#send(batch))) {
          // Flagsmith is unreachable (restart, upgrade): keep the batch, retry on the next flush.
          this.queue.unshift(...batch);
          this.#cap();
          break;
        }
      }
      this.stats.queued = this.queue.length;
    } finally {
      this.flushing = false;
    }
  }

  async #send(batch) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await this.fetch(this.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Environment-Key': this.key,
            'Flagsmith-SDK-User-Agent': 'spanlift-bridge/0.1.0',
          },
          body: JSON.stringify({ events: batch }),
        });
        const body = await res.json().catch(() => ({}));
        if (res.ok || !RETRYABLE.has(res.status)) {
          this.stats.sent += batch.length;
          this.stats.accepted += body.accepted ?? 0;
          this.stats.rejected += body.rejected?.length ?? 0;
          this.stats.lastFlushAt = Date.now();
          if (body.rejected?.length) this.stats.lastError = JSON.stringify(body.rejected.slice(0, 3));
          if (!res.ok) this.log.warn(`flagsmith refused batch: ${res.status} ${JSON.stringify(body).slice(0, 300)}`);
          return true;
        }
        this.stats.lastError = `HTTP ${res.status}`;
      } catch (err) {
        this.stats.lastError = String(err.message || err);
      }
      await new Promise((r) => setTimeout(r, this.backoffMs * 2 ** attempt));
    }
    this.stats.failedBatches++;
    this.log.warn(`Flagsmith unreachable (${this.stats.lastError}); keeping ${batch.length} events to retry`);
    return false;
  }

  close() {
    clearInterval(this.timer);
    return this.flush();
  }
}
