// Batches events to Flagsmith's events API (POST <api>/v1/events), the same
// endpoint and body the Flagsmith SDKs use.

const MAX_BATCH = 500; // well under the 2 MiB body limit
const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);

export class FlagsmithSink {
  constructor({ url, environmentKey, flushMs = 2000, fetchImpl = fetch, log = console }) {
    if (!url || !environmentKey) throw new Error('FLAGSMITH_EVENTS_URL and FLAGSMITH_ENV_KEY are required');
    this.url = url;
    this.key = environmentKey;
    this.fetch = fetchImpl;
    this.log = log;
    this.queue = [];
    this.stats = { sent: 0, accepted: 0, rejected: 0, failedBatches: 0, lastError: null, lastFlushAt: null };
    this.timer = flushMs > 0 ? setInterval(() => this.flush(), flushMs) : null;
    this.timer?.unref?.();
  }

  push(events) {
    this.queue.push(...events);
    if (this.queue.length >= MAX_BATCH) void this.flush();
  }

  async flush() {
    if (this.flushing || this.queue.length === 0) return;
    this.flushing = true;
    try {
      while (this.queue.length) {
        const batch = this.queue.splice(0, MAX_BATCH);
        await this.#send(batch);
      }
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
        this.stats.sent += batch.length;
        this.stats.accepted += body.accepted ?? 0;
        this.stats.rejected += body.rejected?.length ?? 0;
        this.stats.lastFlushAt = Date.now();
        if (body.rejected?.length) this.stats.lastError = JSON.stringify(body.rejected.slice(0, 3));
        if (res.ok || !RETRYABLE.has(res.status)) {
          if (!res.ok) this.log.warn(`flagsmith refused batch: ${res.status} ${JSON.stringify(body).slice(0, 300)}`);
          return;
        }
      } catch (err) {
        this.stats.lastError = String(err.message || err);
      }
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    }
    this.stats.failedBatches++;
    this.log.warn(`dropped a batch of ${batch.length} events after 3 attempts: ${this.stats.lastError}`);
  }

  close() {
    clearInterval(this.timer);
    return this.flush();
  }
}
