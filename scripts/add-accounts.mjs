// Applies the account overlay to a new project before project identifiers are renamed.
import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const PROVIDER_COMMIT = "81fbf250f31c6ab4639d65d7d7b960bb82270f27";

const overlay = fileURLToPath(new URL("../templates/accounts/", import.meta.url));

async function edit(root, path, replacements) {
  const file = join(root, path);
  let text = await readFile(file, "utf8");
  for (const [before, after] of replacements) {
    const start = text.indexOf(before);
    if (start < 0 || text.indexOf(before, start + before.length) >= 0) {
      throw new Error(
        `The account generator expected one matching section in ${path}: ${before.split("\n")[0]}`
      );
    }
    text = text.replace(before, () => after);
  }
  await writeFile(file, text);
}

async function dependencies(root) {
  await edit(root, "deny.toml", [
    ["allow-git = []", 'allow-git = ["https://github.com/atb00ker/rsauth"]'],
    [
      "ignore = []",
      `# Account-provider exceptions reviewed in the pinned RSAuth deny.toml.
# Review these on provider upgrades or by 2027-03-20.
ignore = [
    { id = "RUSTSEC-2026-0387", reason = "Pinned RSAuth's Ristretto OPAQUE suite does not use the affected crypto-bigint arithmetic with secrets" },
    { id = "RUSTSEC-2026-0620", reason = "Pinned RSAuth is built on stable Rust, which does not select the affected nightly-only backend" },
]`,
    ],
    [
      "[bans]",
      `[[licenses.exceptions]]
crate = "quoted_printable"
allow = ["0BSD"]

[bans]`,
    ],
  ]);
  await edit(root, "Cargo.toml", [
    [
      "# External crates\n",
      `# External crates\nrsauth = { git = "https://github.com/atb00ker/rsauth", rev = "${PROVIDER_COMMIT}", default-features = false }\n`,
    ],
  ]);
  await edit(root, "apps/api/Cargo.toml", [
    [
      "[dependencies]\n",
      '[dependencies]\nrsauth = { workspace = true, features = ["axum", "email", "forward", "oidc", "passkey", "password", "postgres", "smtp"] }\n',
    ],
  ]);
  await edit(root, "packages/database/Cargo.toml", [
    ["[dependencies]\n", '[dependencies]\nrsauth = { workspace = true, features = ["migrate"] }\n'],
  ]);
  await edit(root, "packages/middleware/Cargo.toml", [
    [
      "[dependencies]\n",
      '[dependencies]\nrsauth = { workspace = true, features = ["axum"] }\nutoipa-axum = { workspace = true }\n',
    ],
  ]);
}

async function server(root) {
  await edit(root, "apps/api/src/config/env_schema.rs", [
    ["    pub auth_disabled: bool,\n", ""],
    ['        let auth_disabled = parser.parse_or("AUTH_DISABLED", environment.is_local());\n', ""],
    [
      `        // Only a developer's machine may skip token checks; a deployed server never runs open.
        if auth_disabled && !environment.is_local() {
            parser.reject("AUTH_DISABLED");
        }
`,
      "",
    ],
    ["            auth_disabled,\n", ""],
    ["        assert!(config.auth_disabled);\n", ""],
    [
      `    #[test]
    fn requires_auth_outside_local_by_default() {
        let config = AppConfig::parse(&env(&[("ENVIRONMENT", "staging")])).expect("valid");
        assert!(!config.auth_disabled);
    }

    #[test]
    fn refuses_disabled_auth_outside_local() {
        for environment in ["development", "staging", "production"] {
            let error = AppConfig::parse(&env(&[
                ("ENVIRONMENT", environment),
                ("AUTH_DISABLED", "true"),
            ]))
            .expect_err("refused");
            assert_eq!(error.key, "api.config.env.invalid");
            assert_eq!(error.fields, vec!["AUTH_DISABLED"], "{environment}");
        }
    }

`,
      "",
    ],
  ]);
  await edit(root, "apps/api/src/helpers/mod.rs", [
    ["pub mod bootstrap;", "mod accounts;\npub mod bootstrap;"],
  ]);
  await edit(root, "apps/api/src/helpers/bootstrap.rs", [
    [
      "use rustinit_logger::LoggerOptions;\n",
      "use rustinit_logger::LoggerOptions;\nuse rustinit_middleware::AccountAuth;\n",
    ],
    [
      "use crate::config::AppConfig;\n",
      "use crate::config::AppConfig;\nuse crate::helpers::accounts::AccountSettings;\n",
    ],
    ["    pub db: DbPool,\n", "    pub db: DbPool,\n    pub accounts: AccountAuth,\n"],
    [
      `        let db = rustinit_database::create_pool(&config.db);
        migrate::prepare(&db, config.auto_migrate).await?;
`,
      `        let settings = AccountSettings::load(config.environment.is_local())?;
        let db = rustinit_database::create_pool(&config.db);
        migrate::prepare(&db, config.auto_migrate).await?;
        let accounts = settings.build(db.clone()).await?;
`,
    ],
    ["            token_verifier: None,", "            accounts: accounts.clone(),"],
    ["        Ok(Self { config, app, db })", "        Ok(Self { config, app, db, accounts })"],
  ]);
  await edit(root, "apps/api/src/bin/server.rs", [
    ["use std::process::ExitCode;", "use std::io::Write;\nuse std::process::ExitCode;"],
    [
      `        _ => Err("usage: server [migrate]".into()),`,
      `        (Some(command), None) if command == "auth-setup" => {
            writeln!(std::io::stdout(), "{}", rsauth::opaque::generate_setup())?;
            Ok(ExitCode::SUCCESS)
        }
        _ => Err("usage: server [migrate | auth-setup]".into()),`,
    ],
    [
      "    let ApiContext { config, app, db } = context;",
      "    let ApiContext { config, app, db, accounts } = context;",
    ],
    [
      "    serve_app(listener, app, Limits::default(), shutdown()).await?;",
      `    let cleanup = accounts.start_cleanup();
    let served = serve_app(listener, app, Limits::default(), shutdown()).await;
    cleanup.abort();
    let _ = cleanup.await;
    served?;`,
    ],
  ]);
}

async function routes(root) {
  await edit(root, "packages/middleware/src/lib.rs", [
    ["then [`auth()`] around the routes.", "then the RSAuth guard around protected routes."],
    ["pub mod auth;", "pub mod accounts;"],
    ["pub use crate::auth::{PUBLIC_PATHS, UserId, auth};", "pub use crate::accounts::AccountAuth;"],
  ]);
  await rm(join(root, "packages/middleware/src/auth.rs"));
  await edit(root, "packages/middleware/src/cors.rs", [
    [
      "use axum::http::{HeaderValue, Method};",
      "use axum::http::header::RETRY_AFTER;\nuse axum::http::{HeaderValue, Method};",
    ],
    [".expose_headers([REQUEST_ID_HEADER])", ".expose_headers([REQUEST_ID_HEADER, RETRY_AFTER])"],
  ]);
  await edit(root, "apps/api/src/lib.rs", [
    [
      `use axum::middleware::{from_fn, from_fn_with_state};
use rustinit_core::{NoopTokenVerifier, RejectingTokenVerifier, TokenVerifier};`,
      "use axum::middleware::from_fn;\nuse utoipa_axum::router::OpenApiRouter;",
    ],
    [
      "    CorsOptions, auth, catch_panics, cors, deadline, method_not_allowed, not_found, request_id,",
      "    AccountAuth, CorsOptions, catch_panics, cors, deadline, method_not_allowed, not_found, request_id,",
    ],
    [
      `    /// Overrides the verifier chosen from \`AUTH_DISABLED\`. Pass a real implementation here when
    /// the project adds authentication.
    pub token_verifier: Option<Arc<dyn TokenVerifier>>,`,
      "    pub accounts: AccountAuth,",
    ],
    [
      `    let AppDependencies {
        config,
        db,
        token_verifier,
    } = dependencies;

    let verifier = token_verifier.unwrap_or_else(|| default_verifier(&config));`,
      `    let AppDependencies { config, db, accounts } = dependencies;
    let api = accounts.routes().merge(accounts.protect(routes::protected()));
    assemble(config, db, routes::router().nest("/api", api))
}

fn assemble(config: AppConfig, db: DbPool, router: OpenApiRouter<AppState>) -> Router {`,
    ],
    [
      `    let (router, openapi) = routes::router().split_for_parts();

    // \`layer\` wraps everything added before it, so the last layer is the outermost. The docs
    // routes join after the guard: they exist only in \`local\` and need no token there.
    let guarded = router
        .method_not_allowed_fallback(method_not_allowed)
        .fallback(not_found)
        .layer(from_fn_with_state(verifier, auth));`,
      `    let (router, openapi) = router.split_for_parts();
    let guarded = router
        .method_not_allowed_fallback(method_not_allowed)
        .fallback(not_found);`,
    ],
    [
      `
fn default_verifier(config: &AppConfig) -> Arc<dyn TokenVerifier> {
    if config.auth_disabled {
        Arc::new(NoopTokenVerifier)
    } else {
        Arc::new(RejectingTokenVerifier)
    }
}
`,
      "",
    ],
  ]);
  const router = join(root, "apps/api/src/routes/mod.rs");
  const source = await readFile(router, "utf8");
  await writeFile(
    router,
    `${source}
/// Application routes requiring a verified RSAuth session. Mount domain routers here.
pub fn protected() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
}
`
  );
}

async function accountDocs(root) {
  await edit(root, "docs/env.md", [
    [
      `| \`AUTH_DISABLED\` | No | \`true\` for \`local\`, else \`false\` | \`true\` accepts every request (\`NoopTokenVerifier\`); \`false\` uses the configured \`TokenVerifier\`. Refused outside \`local\` |\n`,
      "",
    ],
    [
      `| \`AUTH_DISABLED\` | Behavior |
| --- | --- |
| \`true\` (default for \`local\`, refused elsewhere) | \`NoopTokenVerifier\`: every route passes; the caller is \`dev-user\` |
| \`false\` | \`RejectingTokenVerifier\` placeholder: returns \`401\` until you wire a real provider |

For applications that need sign-in, follow [ADR-005](./adr/005-authentication-with-rsauth.md) to integrate rsauth.`,
      "See [Accounts](./accounts.md) for the RSAuth mail, provider, and browser settings.",
    ],
  ]);
}

async function migrations(root) {
  await edit(root, "packages/database/src/operations/migrate/mod.rs", [
    [
      "    reconcile(pool, &MIGRATOR, auto_migrate).await?;",
      `    if auto_migrate {
        rsauth::migrate(pool).await?;
    } else if !rsauth::schema_status(pool).await?.is_current() {
        return Err("database.auth-migrations.out-of-date".into());
    }
    reconcile(pool, &MIGRATOR, auto_migrate).await?;`,
    ],
  ]);
}

async function generatedChecks(root) {
  // Health route unit tests keep their lightweight router. The account conformance suite
  // exercises the authenticated composition with a real provider and database.
  await edit(root, "apps/api/src/helpers/testing.rs", [
    ["use std::sync::Arc;\n", ""],
    [
      "use rustinit_core::{Environment, LogLevel, TokenVerifier};",
      "use rustinit_core::{Environment, LogLevel};",
    ],
    ["use crate::{AppDependencies, create_app};", "use crate::{assemble, routes};"],
    ["        auth_disabled: true,\n", ""],
    [
      `pub(crate) fn app_with(
    config: AppConfig,
    token_verifier: Option<Arc<dyn TokenVerifier>>,
) -> Router {
    let db = rustinit_database::create_pool(&config.db);
    create_app(AppDependencies {
        config,
        db,
        token_verifier,
    })
}

pub(crate) fn app() -> Router {
    app_with(config(), None)
}`,
      `pub(crate) fn app_with(config: AppConfig) -> Router {
    let db = rustinit_database::create_pool(&config.db);
    assemble(config, db, routes::router())
}

pub(crate) fn app() -> Router {
    app_with(config())
}`,
    ],
  ]);
  await edit(root, "apps/api/src/routes/docs.rs", [
    ["app_with(settings.clone(), None)", "app_with(settings.clone())"],
  ]);
  await edit(root, "apps/api/src/routes/health.rs", [
    ["    use std::sync::Arc;\n\n", ""],
    ["    use rustinit_core::RejectingTokenVerifier;\n", ""],
    [
      "app_with(crate::AppConfig { db, ..config() }, None),",
      "app_with(crate::AppConfig { db, ..config() }),",
    ],
    [
      `
    #[tokio::test]
    async fn health_stays_public_when_auth_is_enabled() {
        let verifier = Some(Arc::new(RejectingTokenVerifier) as Arc<_>);
        let response = get(app_with(config(), verifier), "/health").await;
        assert_eq!(response.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn other_routes_require_a_token_when_auth_is_enabled() {
        let verifier = Some(Arc::new(RejectingTokenVerifier) as Arc<_>);
        let response = get(app_with(config(), verifier), "/missing").await;
        assert_eq!(response.status, StatusCode::UNAUTHORIZED);
        assert_eq!(response.body["code"], "UNAUTHORIZED");
    }
`,
      "\n",
    ],
  ]);
  await edit(root, ".github/workflows/code-quality.yml", [
    [
      "        run: cp apps/api/.env.sample apps/api/.env.local",
      `        run: |
          cp apps/api/.env.sample apps/api/.env.local
          setup="$(cargo run --locked --quiet -p rustinit-api --bin server -- auth-setup)"
          encryption="$(openssl rand -base64 32 | tr '+/' '-_' | tr -d '=\\n')"
          token="$(openssl rand -hex 32)"
          printf 'AUTH_OPAQUE_SETUP=%s\\nAUTH_ENCRYPTION_KEY=%s\\nAUTH_SETUP_TOKEN=%s\\n' "$setup" "$encryption" "$token" >> apps/api/.env.local`,
    ],
  ]);
}

export async function addAccounts(root) {
  await cp(overlay, root, { recursive: true });
  await dependencies(root);
  await server(root);
  await routes(root);
  await migrations(root);
  await generatedChecks(root);
  await accountDocs(root);

  const { addAccountWeb } = await import("./add-account-web.mjs");
  await addAccountWeb(root, PROVIDER_COMMIT);
}
