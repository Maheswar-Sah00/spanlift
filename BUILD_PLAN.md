# Spanlift build plan (Tracks 03 + 01, due 29 Nov 20:00 IST)

The submission form allows several tracks ("Pick every track your project is entering"). Enter **Track 3** (main) and **Track 1** (it runs a real experiment). Track 1 asks for up to 3 screenshots of results in Flagsmith.

## Status (27 Nov, afternoon)
- [x] Self-hosted Flagsmith with Experimentation; warehouse = Flagsmith database.
- [x] Shop = OpenTelemetry Demo (sparse clone in `otel-demo/`). Checkout gets:
  - the Flagsmith OpenFeature Go provider as a *named* provider (flagd keeps the demo's fault flags);
  - experiment flag `checkout_v2`, identity = the shopper's session (`req.UserId`).
  - v2 = "price lock": reads every price, waits a 150 ms settle window, re-reads, and refuses if a price moved. **A deliberately planted regression.** Say so in the README.
- [x] **spanlift-bridge** (`bridge/`): OTLP/HTTP JSON receiver → `$flag_exposure` + metric events → `POST /api/v1/events`. 0 rejected so far.
- [x] **Gate** (`bridge/src/gate.js`) + CLI (`bridge/bin/spanlift.js gate`): wait / refuse / ship in code; approve → `POST experiments/{id}/complete/`, then verifies on 25 fresh identities (issue #9120 guard).
- [x] **Console** at http://127.0.0.1:7077: plain-English answer, 4-step flow, live river, current-vs-v2 table + histogram, Flagsmith verdict bars (right = better), gate rules, decision panel, and a 9-step guided tour (auto-starts on first visit; `?tour=N` opens step N, `?notour` skips it, `?snapshot` = no live stream).
- [x] 17 unit tests (`cd bridge && npm test`).
- [x] **Experiment 2, the AI side feature** (27 Nov evening): the shop's product assistant (`shop/assistant/`, Node) answers catalog questions with a small language model on **Ollama** (CPU). Flagsmith flag `assistant_model` picks the model per shopper: control = Qwen2.5 1.5B, v2 = Qwen2.5 0.5B ("3x smaller"), each capped at 4 CPU threads (`qwen2.5-*-shop` Modelfiles). Telemetry is standard: one OTel API server span per question, **OpenLLMetry** (Traceloop, YC W23) GenAI spans `chat <model>` with `gen_ai.usage.*`, OpenFeature span-event hook. The app grades price / "under $100?" answers against the catalog and writes `app.answer.correct` (its own quality check). Bridge change = config only (`spanlift.yaml`); the server now runs one gate per experiment. Console has tabs (Checkout v2 | AI assistant). Experiment #3 in Flagsmith: primary Answer time (decrease), guardrails Correct answers (not_decrease), Failed answers (not_increase).
  - Page for real people: http://127.0.0.1:7088 (Ask about a product). Bot shoppers: `node scripts/ask-assistant.mjs 300 2`.
  - Setup: `node scripts/setup-experiment.mjs assistant_model`; `sh shop/assistant/ollama/setup.sh` (pulls + creates the 4-thread models).
- [ ] See the gate refuse on real Flagsmith results (latency guardrail), then approve "keep control" on camera.
- [x] README (Judges: start here, Track 03 at a glance, Why this only works on Flagsmith, proof tables, honest limits, AI disclosure).
- [x] Feature Health: bridge reports each gate verdict to Flagsmith's Webhook provider (`bridge/src/health.js`); dashboard UI flag via `scripts/enable-feature-health-ui.mjs` + `infra/flagsmith.ui-flags.yml` (self-hosted allows 1 project, so `feature_health` is an archived flag in the shop project).
- [x] One command: `./spanlift.sh up` (bootstrap tested on an empty Flagsmith on :8100 on 27 Nov).
- [x] Replay site: `site/` (console in replay mode, 150 real frames per experiment, recorded 27 Nov 22:14). Rebuild: `node scripts/record-replay.mjs 150 && node scripts/build-site.mjs`.
- [x] Sink keeps events while Flagsmith is down (was dropping after 3 retries). Gate computes the split check when Flagsmith returns srm_p_value null. 21 tests.
- [x] Repo packaging: `otel-demo/` subset is vendored (nested .git renamed to .git-upstream); `shop/setup.sh` only re-fetches if it's missing.
- [ ] Public read-only demo URL (`SPANLIFT_READONLY=1`) through a tunnel.
- [ ] Headline number from a clean run.
- [ ] Real phones placing orders (user + friends) for the video.
- [ ] Video (Backline style; plan the shot list with the user first).

## Run it
```
docker compose -p spanlift -f infra/flagsmith.compose.yml up -d          # Flagsmith :8000
docker compose -p shop --env-file otel-demo/.env --env-file .env \
  -f otel-demo/compose.yaml -f infra/shop.override.yaml up -d --no-build  # shop :8080, console :7077
node scripts/setup-experiment.mjs                                          # checkout experiment
node scripts/setup-experiment.mjs assistant_model                          # AI assistant experiment (flag too)
sh shop/assistant/ollama/setup.sh                                          # Qwen2.5 1.5B + 0.5B, 4 threads each
node scripts/ask-assistant.mjs 300 2                                       # bot shoppers ask the AI
```

## Gotchas found
- Warehouse for self-hosted events: `warehouse_type: "postgres"` + `config: {"source":"flagsmith_database"}` (`"flagsmith"` means Cloud ClickHouse).
- The variant `key` on an MV option can only be set with a full PUT including `feature` (a PATCH without it returns 500, a Flagsmith bug).
- `chance_to_win` is direction-aware: Flagsmith flips it for lower-is-better metrics, so it always means "chance the variant is better" (services.py `_infer_treatment`). Flagsmith doesn't enforce the experiment's `expected_direction`. The gate does.
- Results are wrapped: `{ "results": { as_of, payload } }`; refresh at most every 5 min.
- Sparse-clone trap: Docker creates missing bind-mount files as folders (`otel-config.yml`, `src/postgresql/init.sql`).
- Port 7070 is taken by AnyDesk on this PC, so the console is on 7077.
- After recreating the bridge container, `localhost:7077` hangs: WSL's `wslrelay` keeps a stale `[::1]:7077` listener. Use **http://127.0.0.1:7077** (restarting Docker Desktop clears it). Prefer `docker cp console/index.html spanlift-bridge:/app/console/index.html` for console-only changes; the server reads the file per request.
- The demo load generator's browser user eats 180% CPU; it's off (HTTP users only, 20 users).
- `spanlift.yaml` is bind-mounted as a single file: editors that replace the file (sed -i) leave the container on the old inode. Recreate the bridge container after editing it.
- Ollama with default threads on a busy 12-thread laptop crawled at ~2 tokens/s (580% CPU, thrashing with the shop). `PARAMETER num_thread 4` per model fixed it (~1.1 s per answer warm). First load of a model under load takes 15–90 s; warm both before filming.
- OTel HTTP auto-instrumentation does not hook an ES-module `http.createServer`, so the OpenFeature span-event hook had no active span and no exposure was recorded. The assistant opens its own server span with the OTel API.
- OTel JS 0.301: `@opentelemetry/sdk-trace-base` is now `@opentelemetry/sdk-trace`, and `new SimpleSpanProcessor({ exporter })` takes an options object. NodeSDK also starts OTLP metrics/log exporters by default; the assistant sets OTEL_METRICS_EXPORTER/OTEL_LOGS_EXPORTER=none.
- OpenLLMetry's OpenAI instrumentation auto-patches `openai` >=4 <7 only; the assistant pins openai@6 and calls `manuallyInstrument(OpenAI)` (ESM).
