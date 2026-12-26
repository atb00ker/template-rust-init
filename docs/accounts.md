# Accounts and recovery with RSAuth

Use `--auth` when generating a project that needs accounts. This adds the mounted RSAuth API and the reference sign-in, sign-out, and recovery screens. The plain starter needs neither a provider nor account settings.

```sh
node scripts/create-project.mjs ../my-app --name my-app --no-native --auth
cd ../my-app
```

For desktop or Android projects, replace `--no-native` with `--api-origin https://api.example.com` to configure the native release CSP. Use the same API origin in the browser client, native client, and RSAuth public URL.

## Configure an account deployment

1. Install the generated project's dependencies. The web build uses the pinned RSAuth vault client. Install the Rust `wasm32-unknown-unknown` target and the same `wasm-bindgen` CLI version as the pin.
2. Copy the generated API and web environment samples to `.env.local` in their respective directories. Supply your own `AUTH_ENCRYPTION_KEY`, `AUTH_SETUP_TOKEN`, and OPAQUE setup for password sign-in. Capture the output of the generated server's `auth-setup` command directly into your secret store. Keep these values out of the web environment.
3. Set `AUTH_PUBLIC_URL` to the trusted origin of the API and `PUBLIC_API_URL` to that same origin. Set `PUBLIC_ACCOUNT_ORIGIN` to the trusted browser origin for account links. Use HTTPS in deployments and configure CORS for that exact browser origin.
4. Start the generated project using its normal API and web commands. Complete first-administrator setup with the token on the sign-in screen. Run the normal migration command before startup if `AUTO_MIGRATE=false`. RSAuth and application migrations use that same entry point, with the auth schema prepared first.

| Path | Operator configuration and what people see |
| --- | --- |
| Password sign-in | Enable `password` in `AUTH_METHODS` and supply the OPAQUE setup. The client enrolls and signs in with OPAQUE. The server never receives a password. |
| Email sign-in | Enable `email` and configure `AUTH_EMAIL_SECRET`, SMTP, and a trusted `AUTH_EMAIL_LINK_URL` ending in `/auth/email`. Set the deployment's new-account policy. |
| Forgotten password | Enable `password,email`, configure mail, and set the trusted `AUTH_PASSWORD_RECOVERY_URL` ending in `/auth/recover`. The user must have a verified email on the local password account. The sign-in page offers **Forgot password?** when the provider reports `passwordRecovery`. |
| MFA and passkeys | Configure RSAuth MFA and its WebAuthn relying party settings as applicable. The sign-in screen follows the typed challenge and offers an unused MFA recovery code at the second step when advertised. The account-level requirements come from RSAuth. |
| Administrator assistance | The setup response advertises local password enrollment and, when explicitly enabled, administrator MFA reset. An authorized administrator performs these through RSAuth. A person who receives a trusted enrollment opens `/auth/enroll` and completes registration on their device. |
| External identity provider | The reference builds `oidc` and `forward`. For OIDC, register the web origin plus `/auth/callback` as a redirect URI for the provider’s public client with PKCE. For forward auth, configure RSAuth’s trusted gateway settings. Direct credential recovery to the identity provider or gateway. |

Verify a local account's email through the standard RSAuth address-change and confirmation flow. Recovery emails are sent only to that verified address. See the [RSAuth integration guide](https://github.com/atb00ker/rsauth/blob/main/docs/integration.md#add-an-address-to-an-account) and [account recovery contract](https://github.com/atb00ker/rsauth/blob/main/docs/account-recovery.md).

After successful recovery the user signs in again and completes any required MFA. The screens show the provider's passkey and recovery outcomes. A device-only vault still requires an existing unlock method. An old password slot can be refreshed after an authorized unlock with another slot. Recovery leaves encrypted data in place.

## Adopt the reference in an existing project

- Use the generated account project as the integration reference. Pin the Rust facade, TypeScript contracts, and vault sources to the same immutable revision. Check the revision in the generated Cargo and JavaScript manifests.
- Mount the provider router below the normal application API prefix so RSAuth owns `/api/auth/*` and `/api/admin/*`. Pass real peer connection information, run both schemas through the shared migration entry point, and start RSAuth's purge task. Put its guard on protected routes. Keep provider types at the adapter and composition root.
- Reuse the account screens and client adapter. Retain the sequence, provider-driven state, accessible labels, and trusted-server binding when adapting theme, localization, and navigation. In a native app, use the same code entry or open the trusted HTTPS recovery page in the browser.
- Run the provider's integration check and this template's conformance suite. Record the provider revision, enabled methods, tested surfaces, and any inapplicable cases.

The [RSAuth integration review](https://github.com/atb00ker/rsauth/blob/main/docs/integration-review.md) covers the trust boundaries. The [rollout issue](https://github.com/atb00ker/template-rust-init/issues/108) tracks adoption separately for Taskies, Milestones, Copilot, Habits, NetWorthDB, and Chisel.

The generated Rust audit allows the pinned RSAuth source and inherits that revision's two reviewed dependency exceptions. Review them when updating the pin or by March 20, 2027. [RSAuth audit policy](https://github.com/atb00ker/rsauth/blob/81fbf250f31c6ab4639d65d7d7b960bb82270f27/deny.toml)

## Conformance

Run `bash scripts/check-recovery.sh` from a RustInit checkout. The command needs Rust, the pinned pnpm version, Docker, the vault build prerequisites above, and Chromium. It creates isolated projects and PostgreSQL and SMTP containers. It exercises the plain starter and the opt-in starter against the pinned provider. The workflow retains desktop and mobile screen examples as a recovery conformance artifact. Existing applications can reuse the scenarios generated under `apps/web/conformance/` with their own disposable database and test mailbox.

| Case | Expected screen or outcome |
| --- | --- |
| Password recovery enabled | **Forgot password?** is available during password sign-in. First-administrator setup stays separate. |
| Email submitted | **Check Your Email** offers code entry and a return path. Unknown addresses receive the same public response. |
| Code or clean-browser link | Continue to **New Password**. The browser clears a recovery fragment before any proof is redeemed. |
| Password registered | **Password Updated** returns the user to normal sign-in. Old passwords and revoked sessions fail. |
| Mail disabled | Password sign-in still works and the API omits password recovery. Document administrator enrollment where offered. |
| MFA or private data | A sign-in challenge, recovery code, and vault unlock are separate steps. Restoring one does not satisfy the others. |
