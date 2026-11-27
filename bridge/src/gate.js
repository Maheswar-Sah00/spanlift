// Spanlift gate: decides, in code, whether an experiment's variant may be rolled out.
//
// Flagsmith computes the statistics (Bayesian lift, 95% credible interval and
// chance_to_win per metric). Flagsmith records each metric's expected direction
// in the experiment ("should not increase", ...) but does not enforce it at
// rollout time. The gate does:
//
//   wait    not enough evidence yet (Flagsmith's own floor: 50 identities per variant)
//   refuse  a guardrail moved the wrong way with >= 95% probability, the traffic
//           split is broken (SRM), or the primary metric hasn't won
//   ship    primary metric won with >= 95% probability and every guardrail is clean
//
// A person still confirms. Rolling out a variant the gate refused is rejected here,
// whatever the caller asks. Keeping control is always allowed.

export const DEFAULT_RULES = {
  minPerVariant: 50,
  primaryWin: 0.95,
  guardrailBad: 0.95,
  srmAlpha: 0.001,
  resultsMaxAgeMs: 5 * 60_000,
};

// Flagsmith's chance_to_win is already direction-aware: for a lower-is-better
// metric it is flipped, so it always means "chance the variant is better"
// (api/experimentation/services.py, _infer_treatment).

/** Probability the variant is better than control. */
export function pBetter(direction, chanceToWin) {
  return chanceToWin ?? null;
}

/** Probability the metric's number went up, whatever "better" means for it. */
export function pUp(direction, chanceToWin) {
  if (chanceToWin == null) return null;
  return direction === 'down' ? 1 - chanceToWin : chanceToWin;
}

/** Probability the metric moved in the direction its guardrail forbids. */
export function pViolates(expected, direction, chanceToWin) {
  const up = pUp(direction, chanceToWin);
  if (up == null) return null;
  if (expected === 'not_increase' || expected === 'decrease') return up;
  if (expected === 'not_decrease' || expected === 'increase') return 1 - up;
  return null;
}

/** The share of identities the experiment planned for control (0.5 unless Flagsmith says otherwise). */
export function plannedShare(experiment) {
  const mv = experiment?.experiment_rollout?.multivariate_feature_state_values;
  const v = Array.isArray(mv) && mv.length === 1 ? Number(mv[0].percentage_allocation) : NaN;
  return Number.isFinite(v) && v > 0 && v < 100 ? 1 - v / 100 : 0.5;
}

/**
 * Sample-ratio-mismatch test: chi-square goodness of fit (1 degree of freedom) of the
 * observed control/variant counts against the planned split. Returns the p-value.
 */
export function srmPValue(nControl, nVariant, controlShare = 0.5) {
  const n = (nControl || 0) + (nVariant || 0);
  if (!n) return null;
  const eC = n * controlShare, eV = n * (1 - controlShare);
  const chi2 = (nControl - eC) ** 2 / eC + (nVariant - eV) ** 2 / eV;
  return erfc(Math.sqrt(chi2 / 2)); // P(X > chi2) for chi-square with 1 df
}

// Complementary error function (Numerical Recipes erfcc, |error| < 1.2e-7).
function erfc(x) {
  const z = Math.abs(x), t = 1 / (1 + z / 2);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806
    + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
}

const pct = (x, d = 1) => (x == null ? '—' : `${(x * 100).toFixed(d)}%`);
const signed = (x) => (x == null ? '—' : `${x > 0 ? '+' : ''}${(x * 100).toFixed(1)}%`);

/**
 * Pure decision function. `experiment` is Flagsmith's experiment detail,
 * `results` its results row ({as_of, payload}), `variant` the treatment key.
 */
export function evaluate(experiment, results, { variant = 'v2', rules = DEFAULT_RULES, now = Date.now() } = {}) {
  const checks = [];
  const metrics = [];
  const payload = results?.payload;
  const out = (decision) => ({
    decision,
    experiment: experiment && { id: experiment.id, name: experiment.name, hypothesis: experiment.hypothesis, status: experiment.status, feature: experiment.feature?.name },
    variant,
    asOf: results?.as_of || null,
    checks,
    metrics,
    rules,
  });

  if (!experiment) {
    checks.push({ id: 'experiment', status: 'wait', label: 'No running experiment found for this flag' });
    return out('wait');
  }
  if (String(experiment.status).toLowerCase() === 'completed') {
    checks.push({ id: 'experiment', status: 'pass', label: `Experiment already completed (decision: ${experiment.rollout_decision || 'none'})` });
    return out('done');
  }
  if (!payload?.metrics?.length) {
    checks.push({ id: 'results', status: 'wait', label: 'Flagsmith has not computed results yet' });
    return out('wait');
  }

  const byId = new Map(payload.metrics.map((m) => [m.metric_id, m]));
  experiment.metrics.forEach((em, i) => {
    const r = byId.get(em.metric);
    const control = r?.variants?.control;
    const treat = r?.variants?.[variant];
    const inf = r?.inference?.[variant] || null;
    const mean = (v) => (v && v.n ? v.sum / v.n : null);
    metrics.push({
      id: em.metric,
      name: em.metric_name,
      role: i === 0 ? 'primary' : 'guardrail',
      aggregation: em.aggregation,
      direction: em.direction,
      expected: em.expected_direction,
      n: { control: control?.n ?? 0, [variant]: treat?.n ?? 0 },
      mean: { control: mean(control), [variant]: mean(treat) },
      lift: inf?.lift ?? null,
      ci: inf ? [inf.ci_low, inf.ci_high] : null,
      chanceToWin: inf?.chance_to_win ?? null,
      pBetter: pBetter(em.direction, inf?.chance_to_win),
      pViolates: i === 0 ? null : pViolates(em.expected_direction, em.direction, inf?.chance_to_win),
    });
  });

  // 1. Evidence floor
  const primary = metrics[0];
  const nMin = Math.min(primary.n.control, primary.n[variant]);
  if (nMin < rules.minPerVariant) {
    checks.push({ id: 'evidence', status: 'wait', label: `Evidence: ${nMin} of ${rules.minPerVariant} shoppers in the smaller variant` });
  } else {
    checks.push({ id: 'evidence', status: 'pass', label: `Evidence: ${primary.n.control} control · ${primary.n[variant]} ${variant} shoppers` });
  }

  // 2. Traffic split
  // Flagsmith 2.29x often returns srm_p_value: null. A missing check is not a pass:
  // Spanlift then runs the same test on Flagsmith's own group sizes.
  const own = payload.srm_p_value == null;
  const srmP = own ? srmPValue(primary.n.control, primary.n[variant], plannedShare(experiment)) : payload.srm_p_value;
  const by = own ? ' (checked by Spanlift: Flagsmith returned no split check)' : '';
  if (srmP == null) {
    checks.push({ id: 'srm', status: 'wait', label: 'Traffic split: no data to check yet', computed: own });
  } else if (srmP < rules.srmAlpha) {
    checks.push({ id: 'srm', status: 'fail', label: `Traffic split is off (SRM p = ${srmP.toExponential(1)})${by}; results can't be trusted`, computed: own, p: srmP });
  } else {
    checks.push({ id: 'srm', status: 'pass', label: `Traffic split matches the plan${by}`, computed: own, p: srmP });
  }

  // 3. Guardrails: refuse when a forbidden move is >= 95% likely
  for (const m of metrics.slice(1)) {
    const enough = Math.min(m.n.control, m.n[variant]) >= rules.minPerVariant;
    const noneEither = m.aggregation === 'occurrence' && m.mean.control === 0 && m.mean[variant] === 0 && enough;
    // Flagsmith returns no lift when the variant has zero occurrences. For a guardrail that
    // forbids an increase, zero in the variant cannot have increased: that's a pass, not "waiting".
    const noneInVariant = m.aggregation === 'occurrence' && m.mean[variant] === 0 && enough
      && (m.expected === 'not_increase' || m.expected === 'decrease');
    if (m.pViolates == null && noneEither) {
      checks.push({ id: `guardrail:${m.id}`, status: 'pass', label: `${m.name}: none in either variant`, metric: m.id });
    } else if (m.pViolates == null && noneInVariant) {
      checks.push({ id: `guardrail:${m.id}`, status: 'pass', label: `${m.name}: none with ${variant}`, metric: m.id });
    } else if (m.pViolates == null) {
      checks.push({ id: `guardrail:${m.id}`, status: 'wait', label: `${m.name}: not enough data`, metric: m.id });
    } else if (m.pViolates >= rules.guardrailBad) {
      checks.push({ id: `guardrail:${m.id}`, status: 'fail', metric: m.id,
        label: `${m.name} ${m.expected === 'not_increase' ? 'went up' : 'went down'} ${signed(m.lift)} (${pct(m.pViolates)} sure) — guardrail "${m.expected.replace('_', ' ')}"` });
    } else {
      checks.push({ id: `guardrail:${m.id}`, status: 'pass', metric: m.id, label: `${m.name} ${signed(m.lift)} — within guardrail` });
    }
  }

  // 4. Primary metric must win
  if (primary.pBetter == null) {
    checks.push({ id: 'primary', status: 'wait', label: `${primary.name}: not enough data`, metric: primary.id });
  } else if (primary.pBetter >= rules.primaryWin) {
    checks.push({ id: 'primary', status: 'pass', metric: primary.id, label: `${primary.name} ${signed(primary.lift)} — ${pct(primary.pBetter)} chance ${variant} is better` });
  } else {
    checks.push({ id: 'primary', status: 'wait', metric: primary.id, label: `${primary.name} ${signed(primary.lift)} — only ${pct(primary.pBetter)} chance ${variant} is better (needs ${pct(rules.primaryWin, 0)})` });
  }

  // 5. Freshness (informational)
  if (results?.as_of && now - Date.parse(results.as_of) > rules.resultsMaxAgeMs * 3) {
    checks.push({ id: 'fresh', status: 'wait', label: `Results are from ${results.as_of}; refreshing` });
  }

  const failed = checks.some((c) => c.status === 'fail');
  const waiting = checks.some((c) => c.status === 'wait');
  // A red guardrail refuses even before the evidence floor is met for the primary.
  return out(failed ? 'refuse' : waiting ? 'wait' : 'ship');
}

/** Talks to the Flagsmith Admin API; keeps the rules above pure and testable. */
export class Gate {
  constructor({ api, adminToken, environmentKey, flag, variant = 'v2', rules = DEFAULT_RULES, fetchImpl = fetch }) {
    this.api = api.replace(/\/$/, '');
    this.token = adminToken;
    this.env = environmentKey;
    this.flag = flag;
    this.variant = variant;
    this.rules = { ...DEFAULT_RULES, ...rules };
    this.fetch = fetchImpl;
    this.lastRefresh = 0;
    this.log = [];
  }

  async #call(method, path, body) {
    const res = await this.fetch(`${this.api}${path}`, {
      method,
      headers: { Authorization: `Token ${this.token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) throw Object.assign(new Error(`${method} ${path} -> ${res.status} ${String(text).slice(0, 300)}`), { status: res.status, data });
    return data;
  }

  async experiment() {
    const list = await this.#call('GET', `/environments/${this.env}/experiments/`);
    const rows = Array.isArray(list) ? list : list.results || [];
    const mine = rows.filter((e) => (e.feature?.name ?? e.feature) === this.flag || e.feature?.name === this.flag);
    const pick = mine.find((e) => ['running', 'paused'].includes(String(e.status).toLowerCase()))
      || rows.find((e) => ['running', 'paused'].includes(String(e.status).toLowerCase()));
    if (!pick) return null;
    return this.#call('GET', `/environments/${this.env}/experiments/${pick.id}/`);
  }

  async check({ refresh = true } = {}) {
    const experiment = await this.experiment();
    if (!experiment) return evaluate(null, null, { variant: this.variant, rules: this.rules });
    const response = await this.#call('GET', `/environments/${this.env}/experiments/${experiment.id}/results/`);
    // Flagsmith wraps the row: { results: { as_of, payload, ... } | null }
    const results = response && 'results' in response ? response.results : response;
    const stale = !results?.as_of || Date.now() - Date.parse(results.as_of) > this.rules.resultsMaxAgeMs;
    if (refresh && stale && Date.now() - this.lastRefresh > this.rules.resultsMaxAgeMs) {
      this.lastRefresh = Date.now();
      await this.#call('POST', `/environments/${this.env}/experiments/${experiment.id}/results/refresh/`).catch(() => {});
    }
    return evaluate(experiment, results, { variant: this.variant, rules: this.rules });
  }

  /**
   * A person's decision. `choice` is 'variant' or 'control'. The gate re-checks
   * first and rejects a variant rollout it did not clear.
   */
  async approve({ choice, approver }) {
    if (!approver) throw Object.assign(new Error('An approver name is required'), { status: 400 });
    const verdict = await this.check({ refresh: false });
    if (!verdict.experiment || verdict.decision === 'done') throw Object.assign(new Error('No running experiment to decide'), { status: 409 });
    if (choice === 'variant' && verdict.decision !== 'ship') {
      const why = verdict.checks.filter((c) => c.status !== 'pass').map((c) => c.label);
      const err = new Error(`Refused: the gate has not cleared ${this.variant}. ${why.join('; ')}`);
      this.log.push({ at: new Date().toISOString(), approver, choice, outcome: 'refused', why });
      throw Object.assign(err, { status: 409, verdict });
    }
    const experiment = await this.#call('GET', `/environments/${this.env}/experiments/${verdict.experiment.id}/`);
    const option = experiment.feature.multivariate_options.find((o) => o.key === this.variant);
    const body = choice === 'variant'
      ? { rollout_decision: 'variant', rollout_variant: option.id }
      : { rollout_decision: 'control' };
    const completed = await this.#call('POST', `/environments/${this.env}/experiments/${experiment.id}/complete/`, body);
    const expected = choice === 'variant' ? (option.string_value ?? this.variant) : experiment.feature.initial_value;
    const verification = await this.verify(expected);
    const entry = { at: new Date().toISOString(), approver, choice, outcome: 'rolled_out', expected, verification, experiment: experiment.id, decision: completed.rollout_decision };
    this.log.push(entry);
    return entry;
  }

  /**
   * After completion, confirm every identity is served the decided value
   * (guards against a leftover experiment override, Flagsmith issue #9120).
   */
  async verify(expected, samples = 25) {
    const results = [];
    for (let i = 0; i < samples; i++) {
      const identifier = `spanlift-verify-${Date.now()}-${i}`;
      const res = await this.fetch(`${this.api}/identities/?identifier=${encodeURIComponent(identifier)}`, {
        headers: { 'X-Environment-Key': this.env },
      });
      const body = await res.json();
      const flag = (body.flags || []).find((f) => f.feature?.name === this.flag);
      results.push(flag ? String(flag.feature_state_value) : null);
    }
    const matching = results.filter((v) => v === String(expected)).length;
    return { expected: String(expected), samples, matching, ok: matching === samples, seen: [...new Set(results)] };
  }
}
