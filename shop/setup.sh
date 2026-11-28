#!/usr/bin/env bash
# Makes sure otel-demo/ holds the OpenTelemetry Demo at a pinned commit with Spanlift's
# checkout patch applied (Flagsmith OpenFeature provider + the checkout_v2 experiment)
# and the storefront patch (restyled shop UI).
set -euo pipefail
cd "$(dirname "$0")/.."
DEMO_COMMIT=d22825002e48923e451edcc37a965a7db9b50f32
# The repo already carries the subset of the demo the shop needs (otel-demo/, with the
# patch applied). Only fetch upstream when that subset is missing.
if [ -f otel-demo/compose.yaml ] && grep -q checkout_v2 otel-demo/src/checkout/main.go 2>/dev/null; then
  echo "otel-demo/ present with the checkout experiment applied (OpenTelemetry Demo @ $DEMO_COMMIT)"
  exit 0
fi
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
# The restyled storefront (UI only: same API routes, session and checkout calls).
if git apply --check ../shop/storefront.patch 2>/dev/null; then
  git apply ../shop/storefront.patch
  echo "Applied shop/storefront.patch"
else
  echo "Storefront patch already applied (or the demo moved); skipping"
fi
