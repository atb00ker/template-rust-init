#!/usr/bin/env bash
# Runs against generated projects with disposable infrastructure only.
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
mkdir -p "$root/.run"
run=$(mktemp -d "$(dirname "$root")/.rustinit-recovery.XXXXXX")
target="${CARGO_TARGET_DIR:-"$root/.run/recovery-target"}"
mkdir -p "$target"
target=$(cd "$target" && pwd)
pg=
mail=
server_pid=
web_pid=

cleanup() {
  local result=$?
  trap - EXIT
  if [[ -n $server_pid ]]; then kill "$server_pid" 2>/dev/null || true; fi
  if [[ -n $web_pid ]]; then kill -- "-$web_pid" 2>/dev/null || true; fi
  if [[ -n $pg ]]; then docker stop "$pg" >/dev/null 2>&1 || true; fi
  if [[ -n $mail ]]; then docker stop "$mail" >/dev/null 2>&1 || true; fi
  if [[ $result -eq 0 ]]; then
    rm -rf -- "$run"
  else
    printf 'Conformance failed. View the private run directory at %s\n' "$run" >&2
  fi
  exit "$result"
}
trap cleanup EXIT

# Generator runs are isolated and do not read local secret files from the template.
node "$root/scripts/create-project.mjs" "$run/plain" --name conformance-plain --no-native
node "$root/scripts/create-project.mjs" "$run/accounts" --name conformance-accounts --no-native --auth
test ! -e "$run/plain/apps/web/src/account"
test ! -e "$run/plain/apps/web/conformance"

pin=$(sed -n 's/^rsauth = .*rev = "\([0-9a-f]\{40\}\)".*/\1/p' "$run/accounts/Cargo.toml")
test -n "$pin"
grep --fixed-strings --quiet "$pin" "$run/accounts/apps/web/package.json"
grep --fixed-strings --quiet "$pin" "$run/accounts/apps/web/scripts/prepare-account-vault.mjs"
git -C "$run/accounts" add .
git init --quiet "$run/rsauth"
git -C "$run/rsauth" fetch --quiet --depth=1 https://github.com/atb00ker/rsauth "$pin"
git -C "$run/rsauth" checkout --quiet --detach FETCH_HEAD
test "$(git -C "$run/rsauth" rev-parse HEAD)" = "$pin"
bash "$run/rsauth/scripts/check-integration.sh" "$run/accounts"

pg=$(docker run --quiet --detach --rm --publish 127.0.0.1::5432 \
  --env POSTGRES_PASSWORD=conformance-test-only \
  postgres:18.6@sha256:e3d24f6906d0760bf4da0dae872415391ededefad23fd471c47dc53b0ddf3c42)
mail=$(docker run --quiet --detach --rm --publish 127.0.0.1::1025 --publish 127.0.0.1::8025 \
  axllent/mailpit:v1.35.1@sha256:1f1a10999bb1ff72519f4d2693b1e08d878dd90f3beeb6abb5ecf1889f960721)
port_of() { docker port "$1" "$2/tcp" | cut -d: -f2; }

for attempt in {1..100}; do
  if docker exec "$pg" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then break; fi
  if [[ $attempt -eq 100 ]]; then printf '%s\n' 'The test database did not start.' >&2; exit 1; fi
  sleep 0.2
done
docker exec "$pg" createdb -U postgres plain
docker exec "$pg" createdb -U postgres accounts

export ENVIRONMENT=local HOST=127.0.0.1 LOG_LEVEL=error
export DB_HOST=127.0.0.1 DB_PORT="$(port_of "$pg" 5432)" DB_USER=postgres DB_PASSWORD=conformance-test-only
export CARGO_TARGET_DIR="$target"

free_port() {
  python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])'
}
wait_http() {
  for attempt in {1..150}; do
    if curl --silent --fail --max-time 2 --output /dev/null "$1"; then return; fi
    sleep 0.2
  done
  printf '%s\n' 'A conformance service did not become ready.' >&2
  return 1
}
stop_api() {
  kill "$server_pid"
  wait "$server_pid"
  server_pid=
}

(
  cd "$run/plain"
  pnpm install --frozen-lockfile
  pnpm --filter @conformance-plain/web build
  cargo build --locked -p conformance-plain-api --bin server
)
plain_port=$(free_port)
PORT="$plain_port" DB_NAME=plain AUTH_DISABLED=true "$target/debug/server" >"$run/plain.log" 2>&1 &
server_pid=$!
wait_http "http://127.0.0.1:$plain_port/health/ready"
test "$(curl --silent --output /dev/null --write-out '%{http_code}' "http://127.0.0.1:$plain_port/api/auth/setup")" = 404
stop_api

(
  cd "$run/accounts"
  pnpm install --frozen-lockfile
  cargo clippy --locked -p conformance-accounts-api --all-targets --all-features -- -D warnings
  cargo test --locked -p conformance-accounts-api
  cargo build --locked -p conformance-accounts-api --bin server
)
api_port=$(free_port)
web_port=$(free_port)
export RECOVERY_TEST_API="http://127.0.0.1:$api_port" RECOVERY_TEST_WEB="http://127.0.0.1:$web_port"
export RECOVERY_TEST_MAILBOX="http://127.0.0.1:$(port_of "$mail" 8025)"
export RECOVERY_TEST_REVISION="$pin"
export RECOVERY_TEST_SETUP_TOKEN="$(openssl rand -hex 24)"
export AUTH_ENCRYPTION_KEY="$(openssl rand -base64 32 | tr '+/' '-_' | tr -d '=\n')"
export AUTH_OPAQUE_SETUP="$("$target/debug/server" auth-setup)"
export AUTH_SETUP_TOKEN="$RECOVERY_TEST_SETUP_TOKEN" AUTH_PUBLIC_URL="$RECOVERY_TEST_API"
export PUBLIC_API_URL="$RECOVERY_TEST_API" PUBLIC_ACCOUNT_ORIGIN="$RECOVERY_TEST_WEB"
export CORS_ALLOWED_ORIGINS="$RECOVERY_TEST_WEB"

PORT="$api_port" DB_NAME=accounts AUTH_METHODS=password,email \
  AUTH_EMAIL_LINK_URL="$RECOVERY_TEST_WEB/auth/email" \
  AUTH_PASSWORD_RECOVERY_URL="$RECOVERY_TEST_WEB/auth/recover" \
  AUTH_EMAIL_SECRET="$(openssl rand -base64 48)" AUTH_EMAIL_PER_HOUR=12 AUTH_EMAIL_IP_PER_HOUR=12 AUTH_EMAIL_TTL_MINUTES=1 \
  AUTH_MFA=true AUTH_MFA_KEY="$(openssl rand -base64 32 | tr '+/' '-_' | tr -d '=\n')" AUTH_MFA_TOTP_SKEW=2 \
  AUTH_SMTP_URL="smtp://127.0.0.1:$(port_of "$mail" 1025)" \
  AUTH_SMTP_FROM=mail@example.test AUTH_SMTP_ALLOW_PLAIN=true \
  "$target/debug/server" >"$run/accounts.log" 2>&1 &
server_pid=$!
wait_http "$RECOVERY_TEST_API/api/auth/setup"

cd "$run/accounts"
pnpm --filter @conformance-accounts/web build
if [[ -z ${CHROMIUM_PATH:-} ]]; then
  CHROMIUM_PATH=$(command -v chromium || command -v google-chrome || true)
  if [[ -z $CHROMIUM_PATH ]]; then pnpm --filter @conformance-accounts/web exec playwright-core install chromium; fi
fi
export CHROMIUM_PATH
setsid pnpm --filter @conformance-accounts/web exec rsbuild dev --host 127.0.0.1 --port "$web_port" >"$run/web.log" 2>&1 &
web_pid=$!
wait_http "$RECOVERY_TEST_WEB/auth/sign-in"
pnpm --filter @conformance-accounts/web exec tsx conformance/recovery-scenarios.mjs
stop_api

check_unavailable() {
  local method=$1
  wait_http "$RECOVERY_TEST_API/api/auth/setup"
  curl --fail --silent "$RECOVERY_TEST_API/api/auth/setup" |
    node -e '
      const d = JSON.parse(require("node:fs").readFileSync(0)).data;
      const method = process.argv[1];
      if (d.passwordRecovery || d.methods.join() !== method ||
          d.administratorPasswordEnrollment !== (method === "password")) process.exit(1);
    ' "$method"
  test "$(curl --silent --output /dev/null --write-out '%{http_code}' --request POST "$RECOVERY_TEST_API/api/auth/password/forgot")" = 404
  pnpm --filter @conformance-accounts/web exec tsx conformance/recovery-unavailable.mjs
  stop_api
}

PORT="$api_port" DB_NAME=accounts AUTO_MIGRATE=false AUTH_METHODS=password \
  "$target/debug/server" >"$run/accounts-no-mail.log" 2>&1 &
server_pid=$!
check_unavailable password

PORT="$api_port" DB_NAME=accounts AUTO_MIGRATE=false AUTH_METHODS=email \
  AUTH_EMAIL_LINK_URL="$RECOVERY_TEST_WEB/auth/email" AUTH_EMAIL_SECRET="$(openssl rand -base64 48)" \
  AUTH_SMTP_URL="smtp://127.0.0.1:$(port_of "$mail" 1025)" \
  AUTH_SMTP_FROM=mail@example.test AUTH_SMTP_ALLOW_PLAIN=true \
  env -u AUTH_OPAQUE_SETUP "$target/debug/server" >"$run/accounts-email-only.log" 2>&1 &
server_pid=$!
check_unavailable email

PORT="$api_port" DB_NAME=accounts AUTO_MIGRATE=false AUTH_METHODS=oidc \
  AUTH_OIDC_ISSUER=https://identity.example.test AUTH_OIDC_CLIENT_ID=conformance-client \
  env -u AUTH_OPAQUE_SETUP "$target/debug/server" >"$run/accounts-provider-only.log" 2>&1 &
server_pid=$!
check_unavailable oidc

printf 'Recovery conformance passed at RSAuth %s.\n' "$pin"
