<div align="center">

# Spanlift!

**Every span is already a metric.**<br>
Turn the OpenTelemetry traces you already send into Flagsmith Experimentation results: checkout time, revenue,<br>
even an AI model's answers. Zero tracking code. Then a gate refuses the rollout while a guardrail is red.

[▶ Demo video (2:31)](https://youtu.be/d2ZQbd5hlqs) · [Live console](https://console.65-20-94-39.sslip.io) · [Live shop](https://shop.65-20-94-39.sslip.io) · [Ask the AI](https://ask.65-20-94-39.sslip.io) · [Install the CLI](#install-the-cli) · [Judges: start here](#judges-start-here) · [Why only Flagsmith](#why-this-only-works-on-flagsmith)

<sub>Built for **Toggle Wars** (WeMakeDevs × Flagsmith, Nov 2026) · **Track 03: Build on Open Source Flagsmith** · two real experiments end to end (Track 01)</sub>

</div>

<p align="center"><a href="https://youtu.be/d2ZQbd5hlqs"><img alt="Watch the Spanlift demo video (2:31)" src="assets/screens/video-thumbnail.png" width="720"></a><br><sub>▶ <a href="https://youtu.be/d2ZQbd5hlqs">Watch the 2:31 demo</a></sub></p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screens/console-blocked-dark.png">
  <img alt="Spanlift console: the new checkout is 91% slower, so it's blocked" src="assets/screens/console-blocked-light.png">
</picture>
<sub>The Spanlift console, replaying a real run recorded on 27 Nov 2026 at 22:14 IST. Every checkout travels the map from the shop, through Spanlift, to Flagsmith; the barrier on the right is the gate.</sub>

<table>
<tr>
<td align="center"><h2>0</h2><sub>lines of tracking code<br>in the services under test</sub></td>
<td align="center"><h2>91%</h2><sub>slower: the new checkout,<br>4,278 shoppers, <b>blocked</b></sub></td>
<td align="center"><h2>55%</h2><sub>faster: a 3× smaller AI model,<br>608 answers, <b>cleared</b></sub></td>
<td align="center"><h2>≤ 15 s</h2><sub>from verdict to <b>Unhealthy</b><br>in Flagsmith's own dashboard</sub></td>
</tr>
</table>

---

## Judges: start here

| | |
|---|---|
| **1 · Look (60 s, nothing to install)** | Open the [live console](https://console.65-20-94-39.sslip.io) (read-only, real data from a running self-hosted Flagsmith). Press **Take the tour**. Flip the **theme** flag. |
| **2 · Watch (2:31)** | [The demo video](https://youtu.be/d2ZQbd5hlqs): one Friday release. The problem, how Flagsmith judges, "Ship v2" refused by the server, Feature Health turning Unhealthy, then a 3× smaller AI model cleared for a person to approve. |
| **3 · Run** | `npx github:Maheswar-Sah00/spanlift status`, or the whole demo with `./spanlift.sh up` ([Run it yourself](#run-it-yourself)). |

### Track 03 at a glance

| Track 03 asks for | Spanlift |
|---|---|
| **Self-hosted Flagsmith** | Flagsmith's official Docker Compose (tested on 2.295.2) with Experimentation on its Postgres warehouse, set up by one script. Every number here came from that instance. |
| **Integrations and plugins** | An **OpenTelemetry Collector exporter target** that writes Flagsmith Experimentation events · the **OpenFeature** Flagsmith providers + tracing hook · a **Feature Health** webhook provider · the **Admin API** for the gate (`complete` + verified rollout) · a **GitHub Action** that gates deploys. |
| **Developer tools** | The **`spanlift` CLI** (`status`, `watch`, `gate --wait` for CI, `init`, `bridge`, `demo`) · the console (verdict, live map, comparison, gate, decision panel, guided tour, light/dark) · setup scripts. |
| **Easy for others to reuse** | One YAML file maps spans to metrics. Any service, any language that emits OpenTelemetry, including AI calls (standard GenAI spans). One small Node service, a Docker image, one-line install. 37 tests. |

---

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/architecture-dark.svg">
  <img alt="Architecture: services emit traces with the flag variant; the Collector sends a copy to Spanlift; Spanlift posts events to Flagsmith; the gate reads Flagsmith's verdict; a person decides" src="assets/diagrams/architecture.svg">
</picture>

1. **Your service evaluates the flag** through OpenFeature with the Flagsmith provider. The tracing hook stamps flag, variant and identity onto the span ([semantic conventions](https://opentelemetry.io/docs/specs/semconv/feature-flags/feature-flags-spans)).
2. **The Collector gets one extra exporter** ([`infra/otelcol-spanlift.yml`](infra/otelcol-spanlift.yml)) and sends Spanlift a copy of every trace.
3. **The bridge** turns spans into `$flag_exposure` + metric events per identity and posts them to Flagsmith's events API, the same endpoint the SDKs use.
4. **Flagsmith Experimentation does the statistics:** lift, 95% interval, chance to win.
5. **The gate** enforces the experiment's own goals in code. **A person** makes the final call.
6. **Flagsmith shows it too:** the verdict lands on the feature as Feature Health.

<details>
<summary><b>The gate's rules, exactly</b></summary>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/gate-dark.svg">
  <img alt="The gate's decision: evidence, split, guardrails, goal; refuse, wait or ship; then a person" src="assets/diagrams/gate.svg">
</picture>

- **wait** until Flagsmith's floor of 50 identities per variant;
- **refuse** if a guardrail moved the forbidden way with ≥ 95% probability, or the traffic split is broken (sample-ratio mismatch);
- **ship** only when the goal metric won with ≥ 95% probability and every guardrail is clean.

Rolling out a variant the gate refused is rejected by the server (HTTP 409), whatever the page says. Keeping control is always allowed. Either way Spanlift completes the experiment in Flagsmith and checks that 25 brand-new identities get the chosen variant ([#9120](https://github.com/Flagsmith/flagsmith/issues/9120)). If Flagsmith is down, events wait in a queue and are delivered when it is back.

![The same verdict inside Flagsmith: checkout_v2 is Unhealthy](assets/screens/flagsmith-feature-health-unhealthy.png)

</details>

### Without Spanlift vs with Spanlift

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/before-after-dark.svg">
  <img alt="Before: trackEvent calls in every service. After: one YAML mapping, outside the code" src="assets/diagrams/before-after.svg">
</picture>

<details>
<summary><b>The code you no longer write</b></summary>

<br>

**Without Spanlift, in every service:**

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

**With Spanlift, once, outside your code** ([`bridge/spanlift.yaml`](bridge/spanlift.yaml)):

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

</details>

**Why it matters.** To measure a Flagsmith experiment today, a developer hand-writes tracking calls at every point that matters, in every service, in every language, for every experiment. The services already record all of it in their traces, and OpenFeature already writes the variant onto the same trace. Spanlift needs nothing more: no helper library in your service, just the standard OpenFeature tracing hook and one YAML file. Any span becomes any metric (a duration, an attribute such as the order total, success or failure), and Flagsmith's own statistics judge it. LaunchDarkly sells this as a paid feature ([metrics from OpenTelemetry traces](https://launchdarkly.com/docs/home/metrics/create-trace-metrics)); Flagsmith has no equivalent, and it is the direction Flagsmith's own engineers explored ([#6918](https://github.com/Flagsmith/flagsmith/issues/6918), [#7012](https://github.com/Flagsmith/flagsmith/issues/7012), [#7013](https://github.com/Flagsmith/flagsmith/issues/7013)).

---

## A release with Spanlift

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/workflow-dark.svg">
  <img alt="Workflow: start an experiment, shoppers split, traces tagged, events sent, Flagsmith judges, spanlift gate fails CI while a guardrail is red, a person approves, rollout verified" src="assets/diagrams/workflow.svg">
</picture>

### Install the CLI

```sh
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/Maheswar-Sah00/spanlift/main/install.sh | sh
```
```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/Maheswar-Sah00/spanlift/main/install.ps1 | iex
```
```sh
# or, with Node 20+ and nothing to install
npx github:Maheswar-Sah00/spanlift status
```

The installers never use sudo or admin rights; they check Node, npm and git, then run `npm i -g github:Maheswar-Sah00/spanlift`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screens/cli-status-dark.png">
  <img alt="spanlift status: checkout v2 blocked (56% slower), the AI model cleared (49% faster)" src="assets/screens/cli-status-light.png" width="720">
</picture>
<br><sub>Real output against the running bridge, 28 Nov 2026, 08:03 IST. The experiment keeps running, so these counts have grown since the 27 Nov snapshot in the Proof section; the verdicts are the same.</sub>

| Command | What it does |
|---|---|
| `spanlift status` | Both experiments at a glance: verdict, shoppers, time distribution, every rule |
| `spanlift watch` | Live stream of checkouts or answers as they become Flagsmith events |
| `spanlift gate --wait` | For CI: exits **0** cleared · **1** refused · **2** still waiting · **70** error; `--summary` writes a Markdown report |
| `spanlift init` | Writes a starter `spanlift.yaml` |
| `spanlift bridge` | Runs the bridge (OTLP in, Flagsmith events out, console on :7070) |
| `spanlift demo` | Points you at the full local demo |

### Gate a deploy with GitHub Actions

```yaml
jobs:
  gate:
    runs-on: ubuntu-latest
    steps:
      - uses: Maheswar-Sah00/spanlift@main
        with:
          flagsmith-api: ${{ vars.FLAGSMITH_API }}
          admin-token: ${{ secrets.FLAGSMITH_ADMIN_TOKEN }}
          environment-key: ${{ secrets.FLAGSMITH_ENV_KEY }}
          flag: checkout_v2
          variant: v2
  deploy:
    needs: gate        # never runs while a guardrail is red
```

The job fails while the gate refuses and writes the reason to the run summary. Full example: [`examples/github-workflow.yml`](examples/github-workflow.yml).

---

## Proof: two real experiments on self-hosted Flagsmith

Numbers as of 27 November 2026. The shop is the [OpenTelemetry Demo](https://github.com/open-telemetry/opentelemetry-demo) (an online telescope shop, about 20 services). Its storefront is restyled (UI only: the session flow, API routes and order payload are unchanged; changed files say "Modified by Spanlift"), and the checkout carries the experiment. It has no event or metric code.

### 1 · Checkout v2 "price lock": **blocked**

v2 re-reads every price, waits 150 ms, re-reads and refuses the order if a price moved. **The slowdown is planted on purpose** so the gate has something real to catch ([`shop/checkout.patch`](shop/checkout.patch): the Flagsmith provider, one flag check and the v2 code).

| Measure (Flagsmith Experimentation) | Current | v2 | Verdict |
|---|---|---|---|
| Shoppers | 2,095 | 2,183 | split is fair (p = 0.18) |
| Checkout time, average (guardrail: must not rise) | 337 ms | 644 ms | **+91%**, 95% range +52% to +131%, **100% sure: red** |
| Revenue per shopper (goal) | | | +3.2%, 69% chance v2 is better: not proven |
| Orders completed / failed (guardrails) | | | no change / none in either group |
| **Gate** | | | **BLOCKED**: "Ship v2" is refused with HTTP 409; Flagsmith shows the feature as Unhealthy |

![Trying to ship v2 anyway: the server refuses, and the attempt is in the history](assets/screens/console-refused.png)
<sub>Trying "Ship v2 to everyone" on the live console, 28 Nov 2026, 01:54 IST: the server refuses in code, nothing changes in Flagsmith, the attempt is logged.</sub>

![Flagsmith's own Experimentation dashboard on the self-hosted server: checkout_v2 results](assets/screens/flagsmith-experiment-checkout-v2.png)
<sub>Flagsmith's own dashboard (self-hosted 2.295.2), Experiments → "Checkout v2: price lock", captured 29 Nov 2026. This is the live deployment's ongoing run (restarted 28 Nov, 2,336 shoppers so far), so its numbers differ from the 27 Nov run above. The page shows the primary metric, revenue per order: Flagsmith's verdict is **Control is the winner**, with v2 at −5.0% (95% credible interval −20.8% to +10.8%). Spanlift's gate reads these same results for every metric, including the checkout-time guardrail.</sub>

### 2 · The shop's AI assistant, a 3× smaller model: **cleared**

The assistant ([`shop/assistant`](shop/assistant)) answers product questions with a small language model on [Ollama](https://ollama.com), on a laptop CPU. A Flagsmith flag picks **Qwen2.5 1.5B** (current) or **Qwen2.5 0.5B** (v2) per shopper. [OpenLLMetry](https://github.com/traceloop/openllmetry) writes a standard GenAI span for every model call; the assistant grades price answers against the catalog (`app.answer.correct`). **Nothing in the bridge is specific to AI:** this experiment is four entries in `spanlift.yaml`.

| Measure (Flagsmith Experimentation) | 1.5B | 0.5B | Verdict |
|---|---|---|---|
| Shoppers (sample size fixed before looking) | 298 | 310 | split is fair (p = 0.63) |
| Answer time, average (goal: must fall) | 2.47 s | 1.12 s | **55% faster**, 100% chance v2 is better |
| Correct answers (guardrail: must not fall) | 76.5% | 74.0% | −3.2%, only 78% likely to be real: **not proven** |
| Failed answers (guardrail) | 1 | 0 | none with v2 |
| **Gate** | | | **CLEARED**, waiting for a person |

![The AI assistant experiment: the smaller model is 55% faster and no rule broke](assets/screens/console-ai-cleared-dark.png)
<sub>Replay of the same real run.</sub>

The two experiments end opposite ways. That is the point: the gate is not a "no" machine. It blocks proven harm and lets proven wins through to a person.

---

## The console

| | |
|---|---|
| ![Light and dark: the theme is a feature flag](assets/screens/console-theme-split.png) | ![The console on phones, dark and light](assets/screens/phone-both.png) |
| **The theme is a feature flag.** Flip it in the nav: the page sweeps from light to dark. | **Works on a phone** for whoever signs off. |

![Side by side: v2's typical checkout takes 2.1× as long](assets/screens/console-compare-dark.png)
<sub>Live comparison, the distribution of checkout times, and the numbers Flagsmith judges on.</sub>

### The shop, in the same design

| | |
|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset="assets/screens/store-dark.png"><img alt="The Astronomy Shop storefront, restyled" src="assets/screens/store-light.png"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="assets/screens/product-dark.png"><img alt="A product page with the AI assistant entry" src="assets/screens/product-light.png"></picture> |
| **Storefront.** UI only: session flow, API routes and order payload are unchanged. | **Product page.** "Ask about this product" opens the AI assistant (experiment 2). |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screens/assistant-dark.png">
  <img alt="The shop's AI assistant, restyled to match the console, light and dark" src="assets/screens/assistant-light.png">
</picture>
<sub>The shop, the AI assistant and the console share one set of design tokens ([`design/tokens.css`](design/tokens.css)); the theme follows you between them (`?theme=`).</sub>

---

## Why this only works on Flagsmith

| Flagsmith feature | What Spanlift does with it |
|---|---|
| **Experimentation events API + warehouse** | Posts `$flag_exposure` and metric events to Flagsmith's own endpoint; they land in the self-hosted Postgres warehouse. Nothing leaves your infrastructure. |
| **Per-metric Bayesian results with direction** | Reads lift, interval and direction-aware chance to win as they are. One exception: Flagsmith 2.295 often returns no sample-ratio check (`srm_p_value: null`), so Spanlift runs that test on Flagsmith's own counts and says so. |
| **Guardrail directions** | Flagsmith stores "should not increase"; Spanlift enforces it at rollout. |
| **Experiment lifecycle** | `complete` with a rollout decision, then a check of 25 fresh identities ([#9120](https://github.com/Flagsmith/flagsmith/issues/9120)). |
| **OpenFeature providers** | Flagsmith's Go and Node providers; OpenFeature's tracing hook puts the variant on the trace, the layer Flagsmith's DevRel works on in the spec ([#373](https://github.com/open-feature/spec/issues/373), [#390](https://github.com/open-feature/spec/issues/390)). |
| **Feature Health** | The verdict appears on the feature through the Webhook provider. |

---

## Run it yourself

You need Docker Desktop with about **8 GB** for Docker, Node 20+, Git and bash (Git Bash on Windows). The first start downloads several GB and takes 15–30 minutes.

```sh
git clone https://github.com/Maheswar-Sah00/spanlift && cd spanlift
./spanlift.sh up        # status · down
```

<details>
<summary><b>What that one command does</b></summary>

1. starts self-hosted Flagsmith with Experimentation and sets it up from zero ([`scripts/bootstrap-flagsmith.mjs`](scripts/bootstrap-flagsmith.mjs): admin, organisation, project, environment, server-side key, the Postgres experimentation warehouse, written to `.env`);
2. creates both experiments with their flags and metrics ([`scripts/setup-experiment.mjs`](scripts/setup-experiment.mjs));
3. turns on Feature Health in the dashboard ([`scripts/enable-feature-health-ui.mjs`](scripts/enable-feature-health-ui.mjs));
4. builds the changed images (checkout, storefront, Spanlift, the assistant) and starts the shop with Spanlift (`otel-demo/`: the subset of the OpenTelemetry Demo it needs, at a pinned commit);
5. pulls the two Qwen2.5 models into Ollama.

Every script is safe to run again. The load generator shops on its own; to ask the AI as 300 shoppers: `node scripts/ask-assistant.mjs 300 1`.

</details>

| Open | |
|---|---|
| Spanlift console | http://127.0.0.1:7077 (127.0.0.1, not localhost, on Windows with WSL) |
| Flagsmith | http://localhost:8000 |
| The shop | http://localhost:8080 |
| Ask the AI | http://127.0.0.1:7088 |

Flagsmith refreshes results at most every 5 minutes and needs 50 shoppers per group.

**On your own services:** add the OpenFeature tracing hook where you evaluate the flag, add the exporter from [`infra/otelcol-spanlift.yml`](infra/otelcol-spanlift.yml) to your Collector, run `spanlift init` and list your flag and spans in `spanlift.yaml`, create matching metrics in Flagsmith.

---

## Honest limits

- **The traffic is simulated shoppers on a real system.** Checkouts come from the OpenTelemetry Demo's load generator; AI questions from [`scripts/ask-assistant.mjs`](scripts/ask-assistant.mjs). The traces, flag evaluations, events and Flagsmith's statistics are all real.
- **Checkout v2's slowdown is planted** (a 150 ms wait plus re-reads). The AI result is not planted.
- **The gate blocks proven harm, not likely harm.** The smaller model's correct answers fell 3.2% with 78% probability: not proof, so the gate cleared it and left the call to a person. A stricter rule ("prove it did not fall by more than 2 points") is the next step.
- **One variant key per experiment** (`v2` against control).
- **OTLP over HTTP with JSON** from the Collector. gRPC and protobuf are not supported yet.
- **The live view is in memory** and resets when the bridge restarts. Flagsmith stays the source of truth; the console then shows Flagsmith's numbers.
- **Feature Health in a self-hosted dashboard** needs Flagsmith's own UI flag (`feature_health`); [`scripts/enable-feature-health-ui.mjs`](scripts/enable-feature-health-ui.mjs) sets it up.
- **The AI assistant runs on CPU** and slows down when the shop is busy.
- **The CLI installs from GitHub** (`npx github:…`), not from the npm registry.

---

## Repository map

| Path | What it is |
|---|---|
| [`bridge/`](bridge) | Spanlift: OTLP receiver, span mapper, Flagsmith sink, gate, Feature Health reporter, console, CLI, tests |
| [`bridge/spanlift.yaml`](bridge/spanlift.yaml) | Which flags are experiments and which spans become metrics |
| [`action.yml`](action.yml), [`examples/`](examples) | The GitHub Action that gates a deploy, and an example workflow |
| [`install.sh`](install.sh), [`install.ps1`](install.ps1) | One-line installers for the CLI |
| [`infra/`](infra) | Flagsmith compose, the shop override, the Collector exporter, the Feature Health UI flag |
| [`otel-demo/`](otel-demo) | The subset of the OpenTelemetry Demo the shop needs (commit `d228250`), with the experiment and the restyled storefront |
| [`shop/`](shop) | The checkout experiment as a patch, the storefront patch, setup, and the AI assistant (Node, OpenFeature, OpenLLMetry, Ollama) |
| [`scripts/`](scripts) | Experiment setup, bot shoppers, Feature Health setup, replay recorder and site builder |
| [`design/`](design), [`assets/diagrams/`](assets/diagrams) | Design tokens (light/dark) and the Excalidraw diagrams (`.excalidraw` files open on excalidraw.com) |
| [`site/`](site) | The always-on replay page |

## AI tools used

Spanlift was built with **Claude Code** (Anthropic's coding agent) working with the author: code, tests, the console, the CLI, scripts, diagrams and this README. The author chose the idea and the experiments, reviewed the work, and ran and checked every result. The demo's AI assistant uses **Qwen2.5** (1.5B and 0.5B) through Ollama.

## Credits

[Flagsmith](https://github.com/Flagsmith/flagsmith) (BSD-3-Clause), [OpenTelemetry Demo](https://github.com/open-telemetry/opentelemetry-demo) (Apache-2.0; `otel-demo/` keeps its files and licence headers; the assistant's product photos in `shop/assistant/public/img/` are the demo's own, resized), [OpenFeature](https://openfeature.dev), [OpenLLMetry](https://github.com/traceloop/openllmetry) (Apache-2.0), [Ollama](https://ollama.com), [Qwen2.5](https://huggingface.co/Qwen) (Apache-2.0), [Geist](https://vercel.com/font) (OFL), [Excalidraw](https://excalidraw.com) (MIT).

Spanlift is BSD-3-Clause, like Flagsmith.
