// Read-only calls to the Spanlift bridge's console API (/api/state, /api/stream).

export const DEFAULT_URL = 'http://127.0.0.1:7077';

export function baseUrl(flagValue, env = process.env) {
  return String(flagValue || env.SPANLIFT_URL || DEFAULT_URL).replace(/\/+$/, '');
}

export function unreachable(base, err) {
  const why = err?.name === 'TimeoutError' ? 'timed out' : err?.cause?.code || err?.cause?.message || err?.message || 'unknown error';
  return Object.assign(new Error(`Can’t reach the Spanlift bridge at ${base} (${why}). Is it running? Try: spanlift demo status`), { code: 'UNREACHABLE' });
}

export async function getState(base, flag, { timeoutMs = 10_000 } = {}) {
  const url = `${base}/api/state${flag ? `?flag=${encodeURIComponent(flag)}` : ''}`;
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { Accept: 'application/json' } });
  } catch (err) {
    throw unreachable(base, err);
  }
  if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}. Is this a Spanlift bridge?`);
  try {
    return await res.json();
  } catch {
    throw new Error(`${url} did not return JSON. Is this a Spanlift bridge?`);
  }
}

/** Every experiment's state: one /api/state call per flag the bridge lists. */
export async function getAllStates(base, onlyFlag) {
  const first = await getState(base, onlyFlag);
  if (onlyFlag) return [first];
  const flags = (first.experiments || []).map((e) => e.flag);
  if (!flags.length) return [first];
  return Promise.all(flags.map((f) => (f === first.flag ? first : getState(base, f))));
}

/**
 * Server-sent events from /api/stream. Calls onState(state) for each message.
 * Resolves when the stream ends; rejects if the connection can't be opened.
 */
export async function streamStates(base, flag, { signal, onState, onOpen }) {
  const url = `${base}/api/stream${flag ? `?flag=${encodeURIComponent(flag)}` : ''}`;
  let res;
  try {
    res = await fetch(url, { signal, headers: { Accept: 'text/event-stream' } });
  } catch (err) {
    if (signal?.aborted) return;
    throw unreachable(base, err);
  }
  if (!res.ok || !res.body) throw new Error(`${url} answered HTTP ${res.status}. Is this a Spanlift bridge?`);
  onOpen?.();
  const decoder = new TextDecoder();
  let buf = '';
  try {
    for await (const chunk of res.body) {
      buf += decoder.decode(chunk, { stream: true }).replace(/\r\n/g, '\n');
      let cut;
      while ((cut = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, cut);
        buf = buf.slice(cut + 2);
        const data = block.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).replace(/^ /, '')).join('\n');
        if (!data) continue;
        try { onState(JSON.parse(data)); } catch { /* a malformed message is skipped, the next one replaces it */ }
      }
    }
  } catch (err) {
    if (!signal?.aborted) throw err;
  }
}
