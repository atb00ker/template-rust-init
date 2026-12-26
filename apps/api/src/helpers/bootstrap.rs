//! The composition root prepares the schema before building the HTTP app.

use std::fmt;

use axum::Router;
use rustinit_core::BoxError;
use rustinit_database::operations::migrate;
use rustinit_database::{DbPool, Env};
use rustinit_logger::LoggerOptions;

use crate::config::AppConfig;
use crate::{AppDependencies, create_app};

pub struct ApiContext {
    pub config: AppConfig,
    pub app: Router,
    pub db: DbPool,
}

impl fmt::Debug for ApiContext {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("ApiContext")
            .field("config", &self.config)
            .finish_non_exhaustive()
    }
}

impl ApiContext {
    /// Builds the context from the process environment. Must run inside a Tokio runtime.
    pub async fn create() -> Result<Self, BoxError> {
        let config = AppConfig::parse(&Env::load())?;
        rustinit_logger::init(LoggerOptions {
            environment: config.environment,
            level: config.log_level,
        })?;

        let db = rustinit_database::create_pool(&config.db);
        migrate::prepare(&db, config.auto_migrate).await?;
        let app = create_app(AppDependencies {
            config: config.clone(),
            db: db.clone(),
            token_verifier: None,
        });

        Ok(Self { config, app, db })
    }
}
