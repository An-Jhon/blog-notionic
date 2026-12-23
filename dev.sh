#!/bin/bash

PORT="${PORT:-3000}"
PIDS="$(lsof -ti tcp:${PORT} 2>/dev/null || true)"

if [ -n "$PIDS" ]; then
  kill $PIDS 2>/dev/null || true
fi

exec corepack pnpm dev
