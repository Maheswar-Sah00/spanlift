# Spanlift

**Your traces already know. Flagsmith experiment results from OpenTelemetry, with zero tracking code.**

Spanlift turns the traces your services already send into Flagsmith Experimentation events, then guards the rollout: nothing ships while one of the experiment's own guardrails is red, and a person makes the final call. The verdict also shows up inside Flagsmith, as Feature Health.

[▶ Demo video](#) · [Live replay (no install)](#) · [Judges: start here](#judges-start-here) · [Why this only works on Flagsmith](#why-this-only-works-on-flagsmith) · [Run it yourself](#run-it-yourself)

Built for **Toggle Wars** (WeMakeDevs × Flagsmith, November 2026), **Track 03: Build on Open Source Flagsmith**. It also runs two real experiments end to end (Track 01).

![Spanlift console: the new checkout is 93% slower, so it's blocked](assets/screens/console-blocked.png)
<sub>The live console on 27 Nov 2026, 22:51 IST, after 4,854 shoppers. The tables below are an earlier snapshot of the same experiment.</sub>

| | |
|---|---|
| **0** | lines of tracking code in the services under test |
| **4,278** | checkouts judged by Flagsmith: the new checkout is **91% slower**, Flagsmith is 100% sure, so the gate **blocks** it |
| **608** | AI answers judged by Flagsmith: a 3× smaller model is **55% faster**, with no proven drop in correct answers, so the gate **clears** it for a person to approve |
| **≤ 15 s** | from Flagsmith's verdict to **Unhealthy** on the feature in Flagsmith's own dashboard |

---

## Judges: start here

1. **See it in 60 seconds, nothing to install:** open the [live replay](#). It is the real console playing back a recorded run of both experiments (labelled as a replay; the buttons are off). Press **Take the tour**.
2. **Watch the [demo video](#)** (2–3 min): real phones order from the shop, Flagsmith judges, "Ship v2" is refused by the server, a person keeps the current checkout.
3. **Run it yourself:** [Run it yourself](#run-it-yourself). Everything is self-hosted Flagsmith in Docker.

### Track 03 at a glance

| Track 03 asks for | Spanlift |
|---|---|
| **Self-hosted Flagsmith** | Flagsmith's official Docker Compose (tested on 2.295.2) with Experimentation on its Postgres warehouse, set up by one script. Every number in this README came from that instance. |
| **Integrations and plugins** | An **OpenTelemetry Collector exporter target** that writes Flagsmith Experimentation events; the **OpenFeature** Flagsmith provider + tracing hook in the services; a **Feature Health** webhook provider; the **Admin API** for the gate (`complete` + verified rollout). |
| **Developer tools** | The Spanlift console (plain-English verdict, live comparison, gate, decision panel, guided tour), the `spanlift gate` CLI for CI (exit 0 only when cleared), setup scripts for experiments and Feature Health. |
| **Easy for others to reuse** | One YAML file maps spans to metrics. Works with any service in any language that emits OpenTelemetry, including AI calls (standard GenAI spans). The bridge is one small Node service and a Docker image. 21 tests. |

---

## The problem

To measure a Flagsmith experiment today, a developer adds tracking code at every point that matters: start a timer before checkout, send `checkout_time` after it, send `order_completed`, send `order_failed` in the error branch, send `revenue`, attach the user. Then again in the next service, in the next language, for the next experiment.

**Your services already record all of this.** Every production system that uses OpenTelemetry writes a trace for each request: which steps ran, how long each took, whether it failed. And the OpenFeature tracing hook already writes which flag variant the user got onto that same trace.

Spanlift connects the two. It reads the traces you already send and turns them into Flagsmith Experimentation events. No tracking code.

LaunchDarkly sells exactly this as a paid feature ([metrics from OpenTelemetry traces](https://launchdarkly.com/docs/home/metrics/create-trace-metrics)). Flagsmith has no equivalent, and it is the direction Flagsmith's own engineers explored ([#6918](https://github.com/Flagsmith/flagsmith/issues/6918), [#7012](https://github.com/Flagsmith/flagsmith/issues/7012), [#7013](https://github.com/Flagsmith/flagsmith/issues/7013): product events through an OpenTelemetry Collector).

### Without Spanlift, in every service

```go
start := time.Now()
order, err := placeOrder(ctx, req)
if err != nil {
    fs.TrackEvent("order.failed", &flagsmith.EventOptions{Identifier: req.UserId, Value: 1})
    return nil, err
}
fs.TrackEvent("checkout.latency_ms", &flagsmith.EventOptions{Identifier: req.UserId, Value: time.Since(start).Milliseconds()})
fs.TrackEvent("order.completed", &flagsmith.EventOptions{Identifier: req.UserId, Value: 1})
fs.TrackEvent("order.revenue", &flagsmith.EventOptions{Identifier: req.UserId, Value: order.Total})
```

### With Spanlift, once, outside your code ([`bridge/spanlift.yaml`](bridge/spanlift.yaml))

```yaml
metrics:
  - event: checkout.latency_ms        # Flagsmith metric event
    service: checkout
    span: "PlaceOrder$"               # the span your service already writes
    value: duration_ms
  - event: order.revenue
    service: checkout
    span: "PlaceOrder$"
    when: ok
    value: attribute:demo.order.amount
```

---

## How it works

```mermaid
flowchart LR
  A[Shopper] --> B[Your service]
  B -- "which variant? (OpenFeature + Flagsmith provider)" --> F[(Flagsmith)]
  B -- traces it already sends --> C[OpenTelemetry Collector]
  C -- "+1 exporter" --> S[Spanlift bridge]
  S -- "$flag_exposure + metric events" --> F
  F -- "Bayesian results per metric" --> G[Spanlift gate]
  G -- "Unhealthy / Healthy" --> FH[Flagsmith Feature Health]
  G --> P{Person}
  P -- "Ship v2: refused while a rule is red" --> G
  P -- "Keep control: completes the experiment, verifies 25 new identities" --> F
```

1. **Your service evaluates the flag** through OpenFeature with the Flagsmith provider. OpenFeature's tracing hook stamps the flag, variant and identity onto the active span (OpenTelemetry's [feature-flag semantic conventions](https://opentelemetry.io/docs/specs/semconv/feature-flags/feature-flags-spans)).
2. **The Collector gets one extra exporter** ([`infra/otelcol-spanlift.yml`](infra/otelcol-spanlift.yml)) and sends a copy of every trace to Spanlift.
3. **The bridge** ([`bridge/src`](bridge/src)) finds each flag evaluation, sends one `$flag_exposure` per identity, and turns the spans named in `spanlift.yaml` into metric events for the same identity (duration, a span attribute, success or error). It posts them to Flagsmith's events API, the same endpoint the SDKs use. If Flagsmith is down, events wait in a queue and are delivered when it is back.
4. **Flagsmith Experimentation does the statistics:** lift, 95% interval and chance to win for every metric.
5. **The gate** ([`bridge/src/gate.js`](bridge/src/gate.js)) applies the experiment's own goals as hard rules, in code:
   - **wait** until Flagsmith's floor of 50 identities per variant;
   - **refuse** if a guardrail moved the forbidden way with ≥ 95% probability, or the traffic split is broken (sample-ratio mismatch);
   - **ship** only when the goal metric won with ≥ 95% probability and every guardrail is clean.
6. **A person decides** in the console (or `spanlift gate --approve` in CI). Rolling out a variant the gate refused is rejected by the server (HTTP 409), whatever the page says. Keeping control is always allowed. Either way Spanlift completes the experiment in Flagsmith and checks 25 brand-new identities get the chosen variant ([#9120](https://github.com/Flagsmith/flagsmith/issues/9120)).
7. **Flagsmith shows it too.** Spanlift reports each verdict to Flagsmith's Feature Health webhook provider, so a blocked rollout is **Unhealthy** on the feature, with the reason and a link back.

![The same verdict inside Flagsmith: checkout_v2 is Unhealthy](assets/screens/flagsmith-feature-health-unhealthy.png)

---

## Proof: two real experiments on self-hosted Flagsmith

Numbers as of 27 November 2026. The checkout experiment keeps running while the shop runs, so the console shows newer counts; the AI experiment's sample size was fixed before looking at its results.

The shop is the [OpenTelemetry Demo](https://github.com/open-telemetry/opentelemetry-demo) (an online telescope shop with about 20 services), unchanged except for the experiments themselves.

### 1. Checkout v2: "price lock" (blocked)

v2 re-reads every price, waits 150 ms, re-reads and refuses the order if a price moved. **This slowdown is planted on purpose** so the gate has something real to catch; we say so up front. The shop's change is the experiment itself ([`shop/checkout.patch`](shop/checkout.patch): the Flagsmith provider, one flag check and the v2 code). It has no event or metric code.

| Measure (Flagsmith Experimentation) | Current | v2 | Verdict |
|---|---|---|---|
| Shoppers | 2,095 | 2,183 | split is fair (p = 0.18) |
| Checkout time, average (guardrail: must not rise) | 337 ms | 644 ms | **+91%**, 95% range +52% to +131%, **100% sure: red** |
| Revenue per shopper (goal) | | | +3.2%, 69% chance v2 is better: not proven |
| Orders completed / failed (guardrails) | | | no change / none in either group |
| **Gate** | | | **BLOCKED**. "Ship v2" is refused with HTTP 409; Flagsmith shows the feature as Unhealthy |

![Trying to ship v2 anyway: the server refuses, and the attempt is in the history](assets/screens/console-refused.png)

### 2. The shop's AI assistant: a 3× smaller model (cleared)

The assistant ([`shop/assistant`](shop/assistant)) answers shoppers' questions about a product with a small language model on [Ollama](https://ollama.com), on a laptop CPU. A Flagsmith flag picks the model per shopper: **Qwen2.5 1.5B** (current) or **Qwen2.5 0.5B** (v2). Its telemetry is standard: [OpenLLMetry](https://github.com/traceloop/openllmetry) (Traceloop) writes a GenAI span for every model call (`chat <model>`, token counts). The assistant grades price questions against the shop's catalog and writes `app.answer.correct` on its span; that is the product's own quality check. **Nothing in the bridge is specific to AI:** this experiment is four new entries in `spanlift.yaml`.

| Measure (Flagsmith Experimentation) | 1.5B | 0.5B | Verdict |
|---|---|---|---|
| Shoppers (sample size fixed before looking at results) | 298 | 310 | split is fair (p = 0.63) |
| Answer time, average (goal: must fall) | 2.47 s | 1.12 s | **55% faster**, 100% chance v2 is better |
| Correct answers (guardrail: must not fall) | 76.5% | 74.0% | -3.2%, but only 78% likely to be a real drop: **not proven** |
| Failed answers (guardrail) | 1 | 0 | none with v2 |
| **Gate** | | | **CLEARED**, waiting for a person |

![The AI assistant experiment: the smaller model is 55% faster and no rule broke](assets/screens/console-ai-cleared.png)

The two experiments end opposite ways. That is the point: the gate is not a "no" machine. It blocks proven harm and lets proven wins through to a person.

---

## Why this only works on Flagsmith

- **Experimentation's events API and warehouse.** Spanlift posts `$flag_exposure` and metric events to Flagsmith's own events endpoint, and they land in the self-hosted Postgres warehouse. Nothing leaves your infrastructure.
- **Per-metric Bayesian results with direction.** Flagsmith computes lift, interval and a direction-aware chance to win for every metric. The gate reads them as they are; it does no statistics of its own except one: Flagsmith 2.295 often returns no sample-ratio check (`srm_p_value: null`), so Spanlift runs that test on Flagsmith's own counts and says so.
- **Guardrails Flagsmith records but does not enforce.** Every experiment metric has an expected direction ("should not increase"). Flagsmith stores it; Spanlift enforces it at rollout.
- **The experiment lifecycle.** `complete` with a rollout decision, then a check of 25 fresh identities, because a completed experiment can leave the old split in place ([#9120](https://github.com/Flagsmith/flagsmith/issues/9120)).
- **OpenFeature + Flagsmith providers.** The services evaluate flags through the Flagsmith OpenFeature providers (Go and Node), and OpenFeature's tracing hook puts the variant on the trace. That hook is the layer Flagsmith's DevRel works on in the OpenFeature spec ([#373](https://github.com/open-feature/spec/issues/373), [#390](https://github.com/open-feature/spec/issues/390)).
- **Feature Health.** The verdict appears on the feature in Flagsmith through its Webhook provider.

---

## Run it yourself

You need Docker Desktop with about **8 GB** of memory for Docker, Node 20+, Git and a bash shell (Git Bash works on Windows). The OpenTelemetry Demo is large: the first start downloads several GB and takes 15–30 minutes.

```sh
git clone https://github.com/Maheswar-Sah00/spanlift && cd spanlift
./spanlift.sh up
```

That one command:
1. starts self-hosted Flagsmith with Experimentation, and sets it up from zero ([`scripts/bootstrap-flagsmith.mjs`](scripts/bootstrap-flagsmith.mjs): admin account, organisation, project, environment, server-side key, the Postgres experimentation warehouse, written to `.env`);
2. creates both experiments with their flags and metrics ([`scripts/setup-experiment.mjs`](scripts/setup-experiment.mjs));
3. turns on Feature Health in the dashboard ([`scripts/enable-feature-health-ui.mjs`](scripts/enable-feature-health-ui.mjs));
4. builds the three changed images (checkout, Spanlift, the assistant) and starts the shop with Spanlift. The shop's files are in `otel-demo/`: the subset of the OpenTelemetry Demo it needs, at a pinned commit, with the checkout experiment applied;
5. pulls the two Qwen2.5 models into Ollama.

`./spanlift.sh status` prints the links, `./spanlift.sh down` stops everything. The setup steps were tested on an empty Flagsmith; every script is safe to run again.

The load generator shops on its own. To ask the AI assistant as 300 shoppers: `node scripts/ask-assistant.mjs 300 1`.

Open **http://127.0.0.1:7077** (use 127.0.0.1, not localhost, on Windows with WSL). Flagsmith refreshes results at most every 5 minutes and needs 50 shoppers per group.

**In CI:** `node bridge/bin/spanlift.js gate` exits 0 only when the gate cleared the experiment (1 refused, 2 waiting).

**Use it on your own services:** add the OpenFeature tracing hook where you evaluate the flag, add the exporter in [`infra/otelcol-spanlift.yml`](infra/otelcol-spanlift.yml) to your Collector, list your flag and spans in `spanlift.yaml`, and create matching metrics in Flagsmith.

---

## Honest limits

- **The traffic is simulated shoppers on a real system.** Checkouts come from the OpenTelemetry Demo's load generator; AI questions from [`scripts/ask-assistant.mjs`](scripts/ask-assistant.mjs). The traces, flag evaluations, events and Flagsmith's statistics are all real. Real phones appear in the video.
- **Checkout v2's slowdown is planted** (a 150 ms wait plus re-reads). The AI result is not planted.
- **The gate blocks proven harm, not likely harm.** The smaller model's correct answers fell 3.2% with 78% probability. That is not proof, so the gate cleared it and left the call to a person. A stricter rule ("prove it did not fall by more than 2 points") is the next step.
- **One variant key per experiment** (`v2` against control).
- **OTLP over HTTP with JSON** from the Collector. gRPC and protobuf are not supported yet.
- **The live view is in memory** and resets when the bridge restarts. Flagsmith stays the source of truth; the console then shows Flagsmith's numbers.
- **Feature Health in a self-hosted dashboard** needs Flagsmith's own UI flag (`feature_health`); [`scripts/enable-feature-health-ui.mjs`](scripts/enable-feature-health-ui.mjs) sets it up. The events API works without it.
- **The AI assistant runs on CPU** and slows down when the shop is busy.

---

## Repository map

| Path | What it is |
|---|---|
| [`bridge/`](bridge) | Spanlift: OTLP receiver, span mapper, Flagsmith sink, gate, Feature Health reporter, console, CLI, tests |
| [`bridge/spanlift.yaml`](bridge/spanlift.yaml) | Which flags are experiments and which spans become metrics |
| [`infra/`](infra) | Flagsmith compose, the shop override, the Collector exporter, the Feature Health UI flag |
| [`otel-demo/`](otel-demo) | The subset of the OpenTelemetry Demo the shop needs (commit `d228250`), with the checkout experiment applied |
| [`shop/checkout.patch`](shop/checkout.patch), [`shop/setup.sh`](shop/setup.sh) | The checkout experiment as a patch; `setup.sh` re-fetches upstream and re-applies it if `otel-demo/` is missing |
| [`shop/assistant/`](shop/assistant) | The AI product assistant (Node, OpenFeature, OpenLLMetry, Ollama) |
| [`scripts/`](scripts) | Experiment setup, bot shoppers, Feature Health setup, replay recorder and site builder |
| [`site/`](site) | The always-on replay page |

## AI tools used

Spanlift was built with **Claude Code** (Anthropic's coding agent) working with the author: code, tests, the console, scripts and this README. The author chose the idea and the experiments, reviewed the work, and ran and checked every result. The demo's AI assistant uses **Qwen2.5** (1.5B and 0.5B) through Ollama.

## Credits

[Flagsmith](https://github.com/Flagsmith/flagsmith) (BSD-3-Clause), [OpenTelemetry Demo](https://github.com/open-telemetry/opentelemetry-demo) (Apache-2.0; `otel-demo/` keeps its files and licence headers), [OpenFeature](https://openfeature.dev), [OpenLLMetry](https://github.com/traceloop/openllmetry) (Apache-2.0), [Ollama](https://ollama.com), [Qwen2.5](https://huggingface.co/Qwen) (Apache-2.0).

Spanlift is BSD-3-Clause, like Flagsmith.
