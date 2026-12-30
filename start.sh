#!/bin/sh
set -eu

API_HOST="127.0.0.1"
API_PORT="${API_PORT:-3101}"
WEB_PORT="${PORT:-3000}"

api_pid=""
web_pid=""

cleanup() {
  trap - TERM INT EXIT
  if [ -n "$web_pid" ] && kill -0 "$web_pid" 2>/dev/null; then
    kill -TERM "$web_pid" 2>/dev/null || true
  fi
  if [ -n "$api_pid" ] && kill -0 "$api_pid" 2>/dev/null; then
    kill -TERM "$api_pid" 2>/dev/null || true
  fi
  wait 2>/dev/null || true
}

trap cleanup TERM INT EXIT

API_HOST="$API_HOST" API_PORT="$API_PORT" python3 /app/api_server.py &
api_pid=$!

attempt=0
while [ "$attempt" -lt 40 ]; do
  if ! kill -0 "$api_pid" 2>/dev/null; then
    echo "API server exited before becoming ready." >&2
    exit 1
  fi
  if python3 -c "import socket; s = socket.create_connection(('$API_HOST', int('$API_PORT')), 0.25); s.close()" 2>/dev/null; then
    break
  fi
  attempt=$((attempt + 1))
  sleep 0.25
done

if [ "$attempt" -ge 40 ]; then
  echo "Timed out waiting for API server on ${API_HOST}:${API_PORT}." >&2
  exit 1
fi

/app/node_modules/.bin/next start -H 0.0.0.0 -p "$WEB_PORT" &
web_pid=$!

while kill -0 "$api_pid" 2>/dev/null && kill -0 "$web_pid" 2>/dev/null; do
  sleep 1
done

status=1
if ! kill -0 "$web_pid" 2>/dev/null; then
  wait "$web_pid" || status=$?
  echo "Next.js server exited with status $status." >&2
elif ! kill -0 "$api_pid" 2>/dev/null; then
  wait "$api_pid" || status=$?
  echo "API server exited with status $status." >&2
fi

exit "$status"
