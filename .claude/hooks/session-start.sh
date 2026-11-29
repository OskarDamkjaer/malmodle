#!/bin/bash
set -euo pipefail

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}"

if [ -n "${HTTPS_PROXY:-}${https_proxy:-}" ]; then
  export NODE_USE_ENV_PROXY=1
fi

npm ci --no-fund --no-audit >/dev/null 2>&1 || echo "session-start: could not install the tools; browser tests will skip" >&2

node scripts/prepare.mjs || echo "session-start: could not build everything; tests that need what is missing will skip" >&2
