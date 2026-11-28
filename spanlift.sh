#!/usr/bin/env bash
# One command for the whole demo: self-hosted Flagsmith, the shop (OpenTelemetry Demo),
# Spanlift, the AI assistant on Ollama, both experiments and Feature Health.
#
#   ./spanlift.sh up       start everything (the first run downloads several GB)
#   ./spanlift.sh status   what is running, and the links
#   ./spanlift.sh down     stop everything (data is kept)
set -euo pipefail
cd "$(dirname "$0")"
export MSYS_NO_PATHCONV=1   # Git Bash on Windows: don't rewrite container paths

flagsmith() { docker compose -p spanlift --env-file .env -f infra/flagsmith.compose.yml "$@"; }
shop() { docker compose -p shop --env-file otel-demo/.env --env-file .env -f otel-demo/compose.yaml -f infra/shop.override.yaml "$@"; }
links() {
  echo
  echo "  Spanlift console   http://127.0.0.1:7077"
  echo "  Flagsmith          http://localhost:8000   (admin@spanlift.local, password in .admin-pw)"
  echo "  Shop               http://localhost:8080"
  echo "  Ask the AI         http://127.0.0.1:7088"
  echo
}

case "${1:-up}" in
  up)
    touch .env
    echo "1/6 Flagsmith (self-hosted, Experimentation on)"
    flagsmith up -d
    node scripts/bootstrap-flagsmith.mjs
    echo "2/6 Experiments: checkout_v2 and assistant_model"
    node scripts/setup-experiment.mjs
    node scripts/setup-experiment.mjs assistant_model
    echo "3/6 Feature Health in the Flagsmith dashboard"
    node scripts/enable-feature-health-ui.mjs
    flagsmith -f infra/flagsmith.ui-flags.yml up -d flagsmith
    echo "4/6 The shop: OpenTelemetry Demo at a pinned commit + the checkout experiment + the restyled storefront"
    bash shop/setup.sh
    shop build checkout frontend spanlift-bridge assistant
    shop up -d --no-build
    echo "5/6 Small language models for the AI assistant"
    sh shop/assistant/ollama/setup.sh
    echo "6/6 Done. Flagsmith needs 50 shoppers per group and refreshes results every 5 minutes."
    echo "    The load generator shops on its own; for the AI: node scripts/ask-assistant.mjs 300 1"
    links
    ;;
  status)
    docker ps --format '{{.Names}}\t{{.Status}}' | grep -E 'spanlift|flagsmith|checkout|assistant|ollama|frontend-proxy|otel-collector' || true
    links
    ;;
  down)
    shop down
    flagsmith down
    ;;
  *)
    echo "usage: ./spanlift.sh [up|status|down]"; exit 64 ;;
esac
