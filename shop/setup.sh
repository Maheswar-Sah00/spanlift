#!/usr/bin/env bash
# Fetches the OpenTelemetry Demo at a pinned commit and applies Spanlift's
# checkout patch (Flagsmith OpenFeature provider + the checkout_v2 experiment).
set -euo pipefail
cd "$(dirname "$0")/.."
DEMO_COMMIT=d22825002e48923e451edcc37a965a7db9b50f32
if [ ! -d otel-demo/.git ]; then
  git clone --filter=blob:none --no-checkout https://github.com/open-telemetry/opentelemetry-demo.git otel-demo
fi
cd otel-demo
git fetch --quiet origin "$DEMO_COMMIT" 2>/dev/null || true
git checkout --quiet "$DEMO_COMMIT"
# Files the demo bind-mounts must exist as files, or Docker creates folders in their place.
for f in otel-config.yml src/postgresql/init.sql; do [ -f "$f" ] || { echo "missing $f"; exit 1; }; done
if git apply --check ../shop/checkout.patch 2>/dev/null; then
  git apply ../shop/checkout.patch
  echo "Applied shop/checkout.patch"
else
  echo "Patch already applied (or the demo moved); skipping"
fi
