// Reports the gate's verdict to Flagsmith Feature Health, through Flagsmith's built-in
// Webhook provider. A rollout the gate blocks shows as Unhealthy on the feature, inside
// Flagsmith's own dashboard, with the reason and a link back to Spanlift.
//
// The provider is found (or created once) with the Admin API; Flagsmith returns its
// webhook URL. Spanlift posts only when a flag's health changes.

export class FeatureHealth {
  constructor({ api, adminToken, environmentKey, publicUrl = 'http://127.0.0.1:7077', fetchImpl = fetch, log = console }) {
    this.api = api.replace(/\/$/, '');
    this.headers = { Authorization: `Token ${adminToken}`, 'Content-Type': 'application/json' };
    this.environmentKey = environmentKey;
    this.publicUrl = publicUrl.replace(/\/$/, '');
    this.fetch = fetchImpl;
    this.log = log;
    this.reported = new Map(); // flag -> { status, at }
    this.ready = null;
  }

  async #json(method, path, body) {
    const res = await this.fetch(`${this.api}${path}`, { method, headers: this.headers, body: body ? JSON.stringify(body) : undefined });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 200)}`);
    return text ? JSON.parse(text) : null;
  }

  /** Finds the project's Webhook health provider, creating it if the project has none. */
  async #init() {
    const env = await this.#json('GET', `/environments/${this.environmentKey}/`);
    const listed = await this.#json('GET', `/projects/${env.project}/feature-health/providers/`);
    let provider = (Array.isArray(listed) ? listed : listed?.results || []).find((p) => p.name === 'Webhook');
    if (!provider) provider = await this.#json('POST', `/projects/${env.project}/feature-health/providers/`, { name: 'Webhook' });
    if (!provider?.webhook_url) throw new Error('Flagsmith returned no webhook_url for the Webhook health provider');
    return { environment: env.name, webhookUrl: provider.webhook_url };
  }

  /** The health Spanlift last reported for a flag, for the console. */
  statusOf(flag) {
    return this.reported.get(flag) || null;
  }

  /** Reports one gate verdict. Healthy unless the gate refuses; nothing is sent if unchanged. */
  async report(flag, verdict) {
    if (!verdict || !['refuse', 'ship', 'wait', 'done'].includes(verdict.decision)) return;
    const status = verdict.decision === 'refuse' ? 'unhealthy' : 'healthy';
    if (this.reported.get(flag)?.status === status) return;
    try {
      this.ready ??= this.#init();
      const { environment, webhookUrl } = await this.ready;
      const res = await this.fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feature: flag, environment, status, reason: reasonFor(flag, verdict, this.publicUrl) }),
      });
      if (!res.ok) throw new Error(`webhook -> ${res.status}`);
      this.reported.set(flag, { status, at: new Date().toISOString() });
    } catch (err) {
      this.ready = null; // retry discovery next time
      this.log.error?.(`feature health: ${err.message}`);
    }
  }
}

export function reasonFor(flag, verdict, publicUrl) {
  const name = verdict.experiment?.name || flag;
  const url_blocks = [{ title: 'Open in Spanlift', url: `${publicUrl}/?flag=${encodeURIComponent(flag)}` }];
  if (verdict.decision === 'refuse') {
    const red = verdict.checks.filter((c) => c.status === 'fail').map((c) => c.label);
    return {
      text_blocks: [
        { title: 'Rollout blocked by the Spanlift gate', text: red.join('\n') },
        { title: 'Why', text: `Flagsmith Experimentation results for "${name}" break one of the experiment's own guardrails. Spanlift refuses to roll out the variant while this rule is red; keeping control is still allowed.` },
      ],
      url_blocks,
    };
  }
  const word = { ship: 'cleared: the goal won and no guardrail is red. A person still approves the rollout.', wait: 'collecting evidence; no guardrail is red.', done: 'experiment completed.' }[verdict.decision];
  return { text_blocks: [{ title: 'Spanlift gate', text: `"${name}": ${word}` }], url_blocks };
}
