#!/usr/bin/env sh
# Pulls the two models and creates the 4-thread copies the assistant uses.
#   sh shop/assistant/ollama/setup.sh
set -e
cd "$(dirname "$0")"
for m in 1.5b 0.5b; do
  docker exec ollama ollama pull "qwen2.5:$m"
  docker cp "qwen2.5-$m-shop.Modelfile" "ollama:/tmp/qwen2.5-$m-shop.Modelfile"
  MSYS_NO_PATHCONV=1 docker exec ollama ollama create "qwen2.5-$m-shop" -f "/tmp/qwen2.5-$m-shop.Modelfile"
done
docker exec ollama ollama list
