# Container Deployment

The [API image](../apps/api/Dockerfile) runs a static Rust server as UID and GID `10001`. The `scratch` image contains only `/server` and a CA bundle. It needs PostgreSQL and an external reverse proxy for HTTPS. Serve the web bundle separately.

## Build and Run

Build from the repository root after reviewing the embedded SQL in `packages/database/migrations/`.

```bash
docker build -f apps/api/Dockerfile -t rustinit-api .
```

Create the PostgreSQL database first. Store the [API environment](./env.md) outside the repository, for example in a protected `/etc/rustinit/api.env` file. Set `ENVIRONMENT=production`, keep authentication enabled and supply `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` and `DB_PASSWORD`. Use a hostname reachable from the container. PostgreSQL TLS verification defaults to on in production. For a private CA, mount its certificate read-only and set `DB_SSL_ROOT_CERT` to the path inside the container.

For a reverse proxy running on the host, publish the HTTP port on loopback.

```bash
docker run -d --name rustinit-api --read-only \
  --env-file /etc/rustinit/api.env \
  -p 127.0.0.1:3000:3000 rustinit-api
curl --fail http://127.0.0.1:3000/health/ready
```

Run the probe once the server logs `api.server.listening`. Terminate TLS at the proxy and forward requests to `http://127.0.0.1:3000`. For a proxy in Docker, use a shared private network and forward to `http://rustinit-api:3000` without publishing the port. Keep the API off the public network.

The server allows 10 seconds for request headers and 30 seconds for the handler, including reading the request body. A handler deadline returns `408` with `REQUEST_TIMEOUT`. The transport also closes an idle connection after 30 seconds without request-body or response-write progress. A steady download can run longer than 30 seconds.

The default limits are 1,024 open connections overall and 64 per socket peer. The server closes new connections from a peer that reaches its limit. A reverse proxy shares its backend connection budget across the clients it serves. Configure per-client limits and slow downstream write timeouts on the proxy. RustInit counts the socket peer and ignores forwarded addresses for this limit. Adjust `Limits` in `apps/api/src/helpers/serve.rs` when a deployment needs a different backend connection budget. The effective peer limit is at most half the overall limit, rounded down to a minimum of one.

## Migrations

By default (`AUTO_MIGRATE=true`), startup applies pending [migrations](./adr/002-database-migrations-and-seed.md) under a PostgreSQL advisory lock before binding the HTTP port. The database account needs schema migration privileges. Back up persistent data before upgrading. Startup never seeds data or changes roles.

To use an API account without schema privileges, run a one-off command with separate migration credentials before starting each release.

```bash
docker run --rm --read-only --env-file /etc/rustinit/migrate.env rustinit-api migrate
```

This invokes `/server migrate` and exits. Supply the same database and environment settings as the API with a user allowed to apply SQL. Set `DB_READONLY_PASSWORD` on this command to manage the project’s read-only reporting role.

Set `AUTO_MIGRATE=false` in the API environment and grant the runtime user `SELECT` on `_sqlx_migrations` alongside its application permissions. This mode requires an exact match between successful migration records and the embedded versions and checksums. Even an empty starter needs the history table created by the manual command. Missing history, a mismatch or a database failure stops startup before the server listens.

### Reporting Role Isolation

The default reporting role is `<DB_NAME>_readonly`. Set `DB_READONLY_USER` explicitly if the default would exceed PostgreSQL's 63-byte identifier limit. Use a fresh name or an existing login dedicated to reporting in this database. An existing login keeps local privileges outside the managed grants. The migration grants `CONNECT` to that role, revokes `CONNECT` from `PUBLIC` on the current database, and grants `SELECT` on the registered tables and columns. It refuses role memberships, administrative attributes, object ownership, and explicit privileges outside the current database.

Give every application database on the server its own reporting role. Before applying the change, grant `CONNECT` explicitly to any runtime, deployment or other approved users that currently rely on `PUBLIC`. Set database-specific access in `pg_hba.conf` for other databases where applications do not manage `CONNECT` privileges. PostgreSQL grants `PUBLIC` access by default on new databases.

If projects already share the old `readonly` login, switch each consumer to its new database-specific credentials. After verifying those connections, have the database operator remove the old login's access, including existing sessions where appropriate. Migrations leave existing explicit grants to other roles in place.

## Upgrade Local Compose from PostgreSQL 18 to 19

PostgreSQL 19 refuses the PostgreSQL 18 data directory. Keep the existing Compose project and its volume on 18.6. Restore into an unused Compose project on a different local port, and retain the original volume until the upgrade is verified.

### Back Up the PostgreSQL 18 Project

Stop the API and background writers before taking the final backup. Keep the PostgreSQL 18 container running for the dump. If you already tried starting the old volume with PostgreSQL 19, bring it back up using your saved pre-upgrade Compose file, the original project name, and the PostgreSQL 18 image pin before dumping.

Set the source project, bootstrap administrator, and database to the existing settings. The example uses the starter defaults and assumes a named application database distinct from `postgres`, `template0`, and `template1`.

```bash
umask 077
backup=$(mktemp -d "$HOME/pg19-upgrade.XXXXXX")
old_project=rustinit
admin=postgres
database=rustinit
source_db=(docker compose --project-name "$old_project" exec -T postgres)

"${source_db[@]}" pg_dumpall -U "$admin" --roles-only > "$backup/roles.sql"
"${source_db[@]}" pg_dump -U "$admin" --format=custom --create "$database" > "$backup/app.dump"
```

Check that both dumps succeeded before continuing. Dump each additional application database separately. Protect the backup directory because the role dump contains password hashes and the database dump contains application data. Keep the existing PostgreSQL settings, client access rules, extension requirements, and application secrets separately. For an account-enabled app, retain its RSAuth secrets so existing credentials and server-readable data still work.

### Restore to a Fresh PostgreSQL 19 Volume

Save this as `$backup/postgres19.yml`. Choose an unused Compose project name and loopback port. Supply `PG19_BOOTSTRAP_USER` as the **same administrator name** used in the source cluster, and `PG19_BOOTSTRAP_PASSWORD_FILE` as the absolute path to a private password file outside the repository. Using the original administrator preserves grants that name that administrator as the grantor.

```yaml
services:
  postgres:
    image: postgres:19.0@sha256:a3b48114862b375a73475637947e96ac529f8833eb805f85e9b3c7257e5f03e8
    ports:
      - "127.0.0.1:55432:5432"
    environment:
      POSTGRES_DB: postgres
      POSTGRES_USER: ${PG19_BOOTSTRAP_USER:?Set the original administrator name}
      POSTGRES_PASSWORD_FILE: /run/secrets/bootstrap_password
    secrets:
      - bootstrap_password
    volumes:
      - postgres_data:/var/lib/postgresql
secrets:
  bootstrap_password:
    file: ${PG19_BOOTSTRAP_PASSWORD_FILE:?Set the private password file path}
volumes:
  postgres_data:
```

Start the new database and check readiness with `pg_isready`. The new cluster already has the bootstrap administrator. Copy `roles.sql` to `roles-restore.sql` in the same private directory, then remove exactly the duplicate `CREATE ROLE` statement, for example `CREATE ROLE postgres;`. Keep its `ALTER ROLE` statement and every grant. Keep the unedited backup.

```bash
new_project=rustinit-pg19
target=(docker compose --project-name "$new_project" -f "$backup/postgres19.yml")
(
  docker info >/dev/null || exit 1
  if docker volume inspect "${new_project}_postgres_data" >/dev/null 2>&1; then
    printf '%s\n' 'Target volume exists. Choose a different project name.' >&2
    exit 1
  fi
  "${target[@]}" up -d postgres
)
```

After startup succeeds, check readiness before attempting the restore. If the check reports that the server is still starting, run it again.

```bash
new_db=("${target[@]}" exec -T postgres)
"${new_db[@]}" pg_isready -h 127.0.0.1 -U "$admin" -d postgres
```

```bash
"${new_db[@]}" psql -v ON_ERROR_STOP=1 -U "$admin" -d postgres < "$backup/roles-restore.sql"
"${new_db[@]}" pg_restore --exit-on-error --create -U "$admin" -d postgres < "$backup/app.dump"
```

Reapply any custom server settings, client access rules, and extensions required by your installation. Verify the PostgreSQL version, database ownership, and representative application records. Test the runtime and reporting credentials and check their expected grants and denials. Point the API at the new port with `AUTO_MIGRATE=false` and check `/health/ready` before reopening writes.

Keep the old project and volume available for rollback. Before reopening writes, rollback means stopping the new API, starting the existing PostgreSQL 18 container if needed, and pointing the API back to its original database settings. After reopening writes, reconcile any changes on PostgreSQL 19 before switching back. Keep the upgrade project and port in your local database commands so they continue to address the restored volume.

## Health Checks

Probe the server from the host or proxy. The runtime image has no shell or HTTP client.

| Probe | Path |
| --- | --- |
| Liveness | `GET /health` |
| Readiness | `GET /health/ready` returns `503` if PostgreSQL becomes unreachable after startup |

On `SIGTERM` the server stops accepting connections, gives in-flight requests 8 seconds to finish, drops the rest and closes the pool. `docker stop` kills a container after 10 seconds, so raise its `--time` together with `Limits::shutdown` in `apps/api/src/helpers/serve.rs`.

## Web App

```bash
pnpm install --frozen-lockfile
PUBLIC_API_URL=https://api.example.com pnpm --filter @rustinit/web build
```

Serve `apps/web/dist` from a static host with a fallback to `index.html` for client-side routes, and with the [cache headers of the progressive web app](./pwa.md#serving-it). Add the web origin (`https://app.example.com`) to the API's `CORS_ALLOWED_ORIGINS`.
