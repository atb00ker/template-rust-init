//! Loads account settings and wires RSAuth to the application database.

use std::{collections::HashMap, sync::Arc};

use rsauth::smtp::{SmtpConfig, SmtpMailer};
use rsauth::{AuthConfig, RsAuth};
use rustinit_core::BoxError;
use rustinit_database::DbPool;
use rustinit_middleware::AccountAuth;

/// Validates settings before startup may modify the database.
pub(crate) struct AccountSettings {
    provider: AuthConfig,
    smtp: Option<SmtpConfig>,
}

impl AccountSettings {
    pub(crate) fn load(local: bool) -> Result<Self, BoxError> {
        let env: HashMap<String, String> = std::env::vars().collect();
        Self::parse(&env, local)
    }

    fn parse(env: &HashMap<String, String>, local: bool) -> Result<Self, BoxError> {
        let provider = AuthConfig::parse(env)?;
        let smtp = SmtpConfig::parse(env)?;
        if !local && provider.setup_token().is_none() {
            return Err("api.accounts.config.invalid AUTH_SETUP_TOKEN".into());
        }
        // Use an SMTP mailbox for local testing, including tests of the recovery link.
        if smtp.as_ref().is_some_and(SmtpConfig::logs) {
            return Err("api.accounts.config.invalid AUTH_SMTP_LOG".into());
        }
        Ok(Self { provider, smtp })
    }

    pub(crate) async fn build(self, db: DbPool) -> Result<AccountAuth, BoxError> {
        let mut builder = RsAuth::builder().pool(db).config(self.provider);
        if let Some(smtp) = self.smtp {
            builder = builder.mailer(Arc::new(SmtpMailer::start(&smtp).await?));
        }
        Ok(AccountAuth::new(builder.build().await?))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn settings() -> HashMap<String, String> {
        HashMap::from([
            ("AUTH_METHODS".to_owned(), "password".to_owned()),
            (
                "AUTH_PUBLIC_URL".to_owned(),
                "http://localhost:3000".to_owned(),
            ),
            (
                "AUTH_OPAQUE_SETUP".to_owned(),
                rsauth::opaque::generate_setup(),
            ),
        ])
    }

    #[test]
    fn refuses_legacy_bypass_for_account_projects() {
        let mut env = settings();
        env.insert("AUTH_DISABLED".to_owned(), "true".to_owned());
        let error = AccountSettings::parse(&env, true)
            .err()
            .expect("refuses bypass");
        assert!(error.to_string().contains("AUTH_DISABLED"));
    }

    #[test]
    fn requires_a_setup_secret_on_deployed_servers() {
        let env = settings();
        assert!(AccountSettings::parse(&env, true).is_ok());
        let error = AccountSettings::parse(&env, false)
            .err()
            .expect("requires setup secret");
        assert_eq!(
            error.to_string(),
            "api.accounts.config.invalid AUTH_SETUP_TOKEN"
        );
    }
}
