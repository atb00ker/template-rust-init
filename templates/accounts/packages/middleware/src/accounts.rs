//! The adapter for RSAuth's account router and authorization layer.

use std::time::Duration;

use rsauth::RsAuth;
use tokio::task::JoinHandle;
use tokio::time::{self, MissedTickBehavior};
use utoipa_axum::router::OpenApiRouter;

#[derive(Clone, Debug)]
pub struct AccountAuth(RsAuth);

impl AccountAuth {
    pub fn new(provider: RsAuth) -> Self {
        Self(provider)
    }

    /// The provider's public and guarded routes, relative to the application's API mount.
    pub fn routes<S: Clone + Send + Sync + 'static>(&self) -> OpenApiRouter<S> {
        self.0.router()
    }

    /// Applies RSAuth session and account checks to protected application routes.
    pub fn protect<S: Clone + Send + Sync + 'static>(
        &self,
        routes: OpenApiRouter<S>,
    ) -> OpenApiRouter<S> {
        routes.layer(self.0.guard())
    }

    /// Runs provider maintenance until the server shuts down.
    pub fn start_cleanup(&self) -> JoinHandle<()> {
        let service = self.0.service().clone();
        tokio::spawn(async move {
            let mut hourly = time::interval(Duration::from_secs(60 * 60));
            hourly.set_missed_tick_behavior(MissedTickBehavior::Skip);
            loop {
                hourly.tick().await;
                if let Err(error) = service.purge().await {
                    tracing::warn!(error = %error, "api.accounts.purge.failed");
                }
            }
        })
    }
}
