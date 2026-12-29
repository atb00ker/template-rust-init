//! Creates the project’s read-only role and limits it to `SELECT` on registered tables.

use sqlx::AssertSqlSafe;

use crate::operations::describe::SCHEMA_TABLES;
use crate::types::{DbPool, ReadonlyConfig};

const IDENTIFIER_LIMIT: usize = 63;
const STATEMENT_TIMEOUT: &str = "30s";

/// Hands the password to the server as a bound value, readable until the transaction ends. sqlx
/// logs the text of every statement at `debug`, and of slow ones at `warn`, but never the bound
/// values.
const SET_PASSWORD: &str = "SELECT set_config('migrate.readonly_password', $1, true)";

// Shared catalog dependencies include explicit database grants and privileges on objects in
// other databases. PUBLIC grants are handled separately by locking down each app database.
const CHECK_ROLE: &str = r"
    SELECT NOT EXISTS (
        SELECT FROM pg_catalog.pg_roles AS roles
        CROSS JOIN pg_catalog.pg_database AS database
        WHERE roles.rolname = $1 AND database.datname = current_database()
          AND (roles.rolsuper OR roles.rolcreatedb OR roles.rolcreaterole OR roles.rolreplication
               OR roles.rolbypassrls OR NOT roles.rolcanlogin OR roles.rolname = current_user
               OR EXISTS (SELECT FROM pg_catalog.pg_auth_members WHERE member = roles.oid)
               OR EXISTS (
                   SELECT FROM pg_catalog.pg_shdepend AS dependency
                   WHERE dependency.refclassid = 'pg_catalog.pg_authid'::regclass
                     AND dependency.refobjid = roles.oid
                     AND (dependency.deptype = 'o'
                          OR (dependency.dbid <> 0 AND dependency.dbid <> database.oid)
                          OR (dependency.dbid = 0
                              AND (dependency.classid <> 'pg_catalog.pg_database'::regclass
                                   OR dependency.objid <> database.oid)))
               ))
    )
";

#[derive(Debug, thiserror::Error)]
pub enum GrantError {
    #[error("database.readonly.invalid-identifier")]
    InvalidIdentifier,
    #[error("database.readonly.database-mismatch")]
    DatabaseMismatch,
    #[error("database.readonly.role-conflict")]
    RoleConflict,
    #[error("database.readonly.password-update-failed")]
    PasswordUpdate,
    #[error("database.readonly.unknown-omitted-column")]
    UnknownOmittedColumn,
    #[error("database.readonly.no-selectable-columns")]
    NoSelectableColumns,
    #[error("database.readonly.query.failed")]
    Query(#[from] sqlx::Error),
}

/// `GRANT SELECT` for one table, limited to the columns that are not omitted.
fn select_grant(
    table: &str,
    all_columns: &[String],
    omitted_columns: &[&str],
    role: &str,
) -> Result<String, GrantError> {
    let quoted_table = quote(table)?;
    if omitted_columns.is_empty() {
        return Ok(format!("GRANT SELECT ON TABLE {quoted_table} TO {role};"));
    }

    if omitted_columns
        .iter()
        .any(|omitted| !all_columns.iter().any(|column| column == omitted))
    {
        return Err(GrantError::UnknownOmittedColumn);
    }

    let selectable = all_columns
        .iter()
        .filter(|column| !omitted_columns.contains(&column.as_str()))
        .map(|column| quote(column))
        .collect::<Result<Vec<_>, _>>()?;
    if selectable.is_empty() {
        return Err(GrantError::NoSelectableColumns);
    }

    Ok(format!(
        "GRANT SELECT ({}) ON {quoted_table} TO {role};",
        selectable.join(", ")
    ))
}

/// Grants for the current database, with the explicit table policy applied after the blanket revoke.
fn statements(database: &str, role: &str, table_grants: Vec<String>) -> Vec<String> {
    let mut statements = vec![
        format!("REVOKE CONNECT ON DATABASE {database} FROM PUBLIC;"),
        format!("GRANT CONNECT ON DATABASE {database} TO {role};"),
        format!("GRANT USAGE ON SCHEMA public TO {role};"),
        format!("REVOKE SELECT ON ALL TABLES IN SCHEMA public FROM {role};"),
    ];
    statements.extend(table_grants);
    statements.extend([
        format!("GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO {role};"),
        format!("ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO {role};"),
        format!("ALTER ROLE {role} SET default_transaction_read_only = on;"),
        format!("ALTER ROLE {role} SET statement_timeout = '{STATEMENT_TIMEOUT}';"),
        "REVOKE ALL ON FUNCTION pg_catalog.pg_sleep(double precision) FROM PUBLIC;".to_owned(),
        "REVOKE ALL ON FUNCTION pg_catalog.pg_terminate_backend(integer, bigint) FROM PUBLIC;"
            .to_owned(),
        format!("REVOKE ALL ON FUNCTION pg_catalog.pg_sleep(double precision) FROM {role};"),
        format!(
            "REVOKE ALL ON FUNCTION pg_catalog.pg_terminate_backend(integer, bigint) FROM {role};"
        ),
    ]);
    statements
}

/// Applies every statement for the tables in `SCHEMA_TABLES`.
pub async fn grant(
    pool: &DbPool,
    database: &str,
    config: &ReadonlyConfig,
) -> Result<(), GrantError> {
    let quoted_database = quote(database)?;
    let role = quote(&config.username)?;
    let role_name = &config.username;
    if role_name.starts_with("pg_") {
        return Err(GrantError::InvalidIdentifier);
    }
    let mut table_grants = Vec::with_capacity(SCHEMA_TABLES.len());
    for table in SCHEMA_TABLES {
        let omitted: Vec<&str> = table
            .omitted_columns
            .iter()
            .map(|column| column.name)
            .collect();
        let columns = if omitted.is_empty() {
            Vec::new()
        } else {
            columns(pool, table.name).await?
        };
        table_grants.push(select_grant(table.name, &columns, &omitted, &role)?);
    }

    let mut transaction = pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED")
        .execute(&mut *transaction)
        .await?;
    let same_database: bool = sqlx::query_scalar("SELECT current_database()::text = $1")
        .bind(database)
        .fetch_one(&mut *transaction)
        .await?;
    if !same_database {
        return Err(GrantError::DatabaseMismatch);
    }
    let create = format!(
        "DO $$ BEGIN
           IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '{role_name}') THEN
             CREATE USER {role} NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
           END IF;
         END $$"
    );
    sqlx::raw_sql(AssertSqlSafe(create))
        .execute(&mut *transaction)
        .await?;
    if !role_is_safe(&mut transaction, role_name).await? {
        return Err(GrantError::RoleConflict);
    }
    sqlx::query(SET_PASSWORD)
        .bind(&config.password)
        .execute(&mut *transaction)
        .await?;
    let set_password = format!(
        "DO $$ BEGIN
           EXECUTE format('ALTER USER {role} WITH PASSWORD %L',
                          current_setting('migrate.readonly_password'));
         END $$"
    );
    sqlx::raw_sql(AssertSqlSafe(set_password))
        .execute(&mut *transaction)
        .await
        .map_err(|_| GrantError::PasswordUpdate)?;
    // Updating the cluster-wide role serializes concurrent grants of the same role. Recheck
    // against a fresh snapshot before granting anything, so the losing migration rolls back.
    if !role_is_safe(&mut transaction, role_name).await? {
        return Err(GrantError::RoleConflict);
    }
    for statement in statements(&quoted_database, &role, table_grants) {
        sqlx::raw_sql(AssertSqlSafe(statement))
            .execute(&mut *transaction)
            .await?;
    }
    transaction.commit().await?;
    Ok(())
}

async fn role_is_safe(connection: &mut sqlx::PgConnection, role: &str) -> Result<bool, GrantError> {
    Ok(sqlx::query_scalar(CHECK_ROLE)
        .bind(role)
        .fetch_one(connection)
        .await?)
}

async fn columns(pool: &DbPool, table: &str) -> Result<Vec<String>, GrantError> {
    let names = sqlx::query_scalar(
        "SELECT column_name::text FROM information_schema.columns \
         WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position",
    )
    .bind(table)
    .fetch_all(pool)
    .await?;
    Ok(names)
}

pub(crate) fn valid_identifier(identifier: &str) -> bool {
    let mut chars = identifier.chars();
    identifier.len() <= IDENTIFIER_LIMIT
        && chars
            .next()
            .is_some_and(|first| first.is_ascii_alphabetic() || first == '_')
        && chars.all(|rest| rest.is_ascii_alphanumeric() || rest == '_')
}

fn quote(identifier: &str) -> Result<String, GrantError> {
    if valid_identifier(identifier) {
        Ok(format!("\"{identifier}\""))
    } else {
        Err(GrantError::InvalidIdentifier)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::{connect_options, pool_options};
    use crate::operations::migrate;
    use crate::{DbConfig, Env, create_pool};

    const TEST_ROLE: &str = "widgets_readonly";

    fn sql() -> String {
        statements(r#""widgets""#, TEST_ROLE, Vec::new()).join("\n")
    }

    fn names(columns: &[&str]) -> Vec<String> {
        columns.iter().map(|column| (*column).to_owned()).collect()
    }

    #[tokio::test]
    #[ignore = "requires disposable Postgres; see the local checks in CLAUDE.md"]
    async fn database_roles_are_isolated() -> Result<(), rustinit_core::BoxError> {
        let config = DbConfig::parse(&Env::load())?;
        let admin = create_pool(&config);
        let suffix: String = sqlx::query_scalar("SELECT replace(gen_random_uuid()::text, '-', '')")
            .fetch_one(&admin)
            .await?;
        let first = fixture_database(&admin, &config, format!("ro_first_{suffix}")).await?;
        let second = fixture_database(&admin, &config, format!("ro_second_{suffix}")).await?;
        let first_role = ReadonlyConfig {
            username: format!("{}_readonly", first.database),
            password: r"pa'ss\'$$".to_owned(),
        };
        let second_role = ReadonlyConfig {
            username: format!("{}_readonly", second.database),
            password: "separate fixture".to_owned(),
        };

        let first_pool = create_pool(&first);
        let second_pool = create_pool(&second);
        migrate::prepare(&first_pool, true).await?;
        migrate::prepare(&second_pool, true).await?;
        grant(&first_pool, &first.database, &first_role).await?;
        grant(&second_pool, &second.database, &second_role).await?;
        grant(&first_pool, &first.database, &first_role).await?;

        let reuse = ReadonlyConfig {
            password: "incorrect replacement".to_owned(),
            ..first_role.clone()
        };
        assert!(matches!(
            grant(&second_pool, &second.database, &reuse).await,
            Err(GrantError::RoleConflict)
        ));
        for (database, other_database, role) in [
            (&first, &second, &first_role),
            (&second, &first, &second_role),
        ] {
            assert_connection(database, other_database, role).await?;
        }
        let racing_role = format!("ro_race_{suffix}");
        sqlx::raw_sql(AssertSqlSafe(format!(
            "CREATE USER {}",
            quote(&racing_role)?
        )))
        .execute(&admin)
        .await?;
        let first_candidate = ReadonlyConfig {
            username: racing_role.clone(),
            password: "first migration".to_owned(),
        };
        let second_candidate = ReadonlyConfig {
            username: racing_role.clone(),
            password: "second migration".to_owned(),
        };
        let (first_result, second_result) = tokio::join!(
            grant(&first_pool, &first.database, &first_candidate),
            grant(&second_pool, &second.database, &second_candidate),
        );
        let (winner, loser, credential) = match (first_result, second_result) {
            (Ok(()), Err(_)) => (&first, &second, &first_candidate),
            (Err(_), Ok(())) => (&second, &first, &second_candidate),
            results => panic!("expected one successful concurrent grant, got {results:?}"),
        };
        assert_connection(winner, loser, credential).await?;
        first_pool.close().await;
        second_pool.close().await;
        for database in [first.database, second.database] {
            sqlx::raw_sql(AssertSqlSafe(format!(
                "DROP DATABASE {}",
                quote(&database)?
            )))
            .execute(&admin)
            .await?;
        }
        for username in [first_role.username, second_role.username, racing_role] {
            sqlx::raw_sql(AssertSqlSafe(format!("DROP ROLE {}", quote(&username)?)))
                .execute(&admin)
                .await?;
        }
        Ok(())
    }

    async fn assert_connection(
        database: &DbConfig,
        other_database: &DbConfig,
        role: &ReadonlyConfig,
    ) -> Result<(), rustinit_core::BoxError> {
        let reader = reader_config(database, role);
        let pool = pool_options(&reader)
            .connect_with(connect_options(&reader))
            .await?;
        let identity: (String, String) =
            sqlx::query_as("SELECT current_database()::text, current_user::text")
                .fetch_one(&pool)
                .await?;
        assert_eq!(identity, (database.database.clone(), role.username.clone()));
        pool.close().await;

        let other_reader = reader_config(other_database, role);
        let error = pool_options(&other_reader)
            .connect_with(connect_options(&other_reader))
            .await
            .expect_err("cross-database login must be denied");
        assert_eq!(
            error
                .as_database_error()
                .and_then(sqlx::error::DatabaseError::code)
                .as_deref(),
            Some("42501")
        );
        Ok(())
    }

    async fn fixture_database(
        pool: &DbPool,
        config: &DbConfig,
        name: String,
    ) -> Result<DbConfig, rustinit_core::BoxError> {
        sqlx::raw_sql(AssertSqlSafe(format!("CREATE DATABASE {}", quote(&name)?)))
            .execute(pool)
            .await?;
        Ok(DbConfig {
            database: name,
            ..config.clone()
        })
    }

    fn reader_config(database: &DbConfig, role: &ReadonlyConfig) -> DbConfig {
        DbConfig {
            username: role.username.clone(),
            password: role.password.clone(),
            ..database.clone()
        }
    }

    #[test]
    fn includes_read_only_grants_and_session_limits() {
        let sql = sql();
        assert!(sql.contains("REVOKE CONNECT ON DATABASE \"widgets\" FROM PUBLIC"));
        assert!(sql.contains("GRANT CONNECT ON DATABASE \"widgets\" TO widgets_readonly"));
        assert!(sql.contains("REVOKE SELECT ON ALL TABLES IN SCHEMA public FROM widgets_readonly"));
        assert!(!sql.contains("GRANT SELECT ON TABLES"));
        assert!(sql.contains("default_transaction_read_only = on"));
        assert!(sql.contains("statement_timeout = '30s'"));
        assert!(
            sql.contains(
                "REVOKE ALL ON FUNCTION pg_catalog.pg_sleep(double precision) FROM PUBLIC"
            )
        );
    }

    #[test]
    fn grants_only_non_omitted_columns() {
        let statement =
            select_grant("users", &names(&["id", "token"]), &["token"], TEST_ROLE).expect("valid");
        assert_eq!(
            statement,
            "GRANT SELECT (\"id\") ON \"users\" TO widgets_readonly;"
        );
    }

    #[test]
    fn grants_full_table_when_nothing_is_omitted() {
        let statement = select_grant("teams", &names(&["id"]), &[], TEST_ROLE).expect("valid");
        assert_eq!(
            statement,
            "GRANT SELECT ON TABLE \"teams\" TO widgets_readonly;"
        );
    }

    #[test]
    fn rejects_unknown_omitted_columns() {
        let error =
            select_grant("users", &names(&["id"]), &["token"], TEST_ROLE).expect_err("invalid");
        assert_eq!(
            error.to_string(),
            "database.readonly.unknown-omitted-column"
        );
    }

    #[test]
    fn rejects_omitting_every_column() {
        let error =
            select_grant("users", &names(&["token"]), &["token"], TEST_ROLE).expect_err("invalid");
        assert_eq!(error.to_string(), "database.readonly.no-selectable-columns");
    }

    #[test]
    fn rejects_invalid_identifiers() {
        let error =
            select_grant("bad-name", &names(&["id"]), &["id"], TEST_ROLE).expect_err("invalid");
        assert_eq!(error.to_string(), "database.readonly.invalid-identifier");
    }
}
