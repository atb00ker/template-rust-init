import {
  authRoutes,
  bindToServer,
  type OidcProviderResponse,
  oidcSessionRequestSchema,
  signInBodySchema,
} from "@rsauth/contracts";
import { accountPath, browserOrigin } from "@web/account/paths";
import { AccountInputError, accountPost, accountServer } from "@web/account/request";

const messageType = "account-oidc-callback";

function captureCallback(): string | undefined {
  const { pathname, search, origin, href } = window.location;
  if (pathname !== accountPath.callback || !search) return;
  window.history.replaceState(window.history.state, "", pathname);
  if (origin === browserOrigin) return href;
}

const callback = captureCallback();

export function returnToSignIn() {
  if (!callback || !window.opener) return false;
  window.opener.postMessage({ type: messageType, href: callback }, browserOrigin);
  window.close();
  return true;
}

function waitForCallback(popup: Window, redirect: URL, signal: AbortSignal): Promise<URL> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      window.removeEventListener("message", receive);
      signal.removeEventListener("abort", cancel);
      window.clearInterval(interrupted);
      window.clearTimeout(timeout);
    };
    const cancel = () => {
      cleanup();
      reject(new AccountInputError("Sign-in with your provider was canceled or timed out."));
    };
    const receive = (event: MessageEvent) => {
      if (
        event.origin !== redirect.origin ||
        event.source !== popup ||
        event.data?.type !== messageType
      )
        return;
      if (typeof event.data.href !== "string") return;
      let url: URL;
      try {
        url = new URL(event.data.href);
      } catch {
        return;
      }
      if (url.origin !== redirect.origin || url.pathname !== redirect.pathname) return;
      cleanup();
      resolve(url);
    };
    window.addEventListener("message", receive);
    signal.addEventListener("abort", cancel, { once: true });
    const interrupted = window.setInterval(() => {
      if (popup.closed) cancel();
    }, 500);
    const timeout = window.setTimeout(cancel, 300_000);
    if (signal.aborted) cancel();
  });
}

export async function signInOidc(provider: OidcProviderResponse, signal: AbortSignal) {
  if (window.location.origin !== browserOrigin) {
    throw new AccountInputError(
      "Open the trusted web sign-in site to continue with your provider."
    );
  }
  const popup = window.open("about:blank", "_blank", "popup");
  if (!popup) throw new AccountInputError("Allow the sign-in window to open and try again.");
  try {
    const oidc = await import("openid-client");
    const config = await oidc.discovery(
      new URL(provider.issuer),
      provider.clientId,
      {},
      oidc.None()
    );
    const redirect = new URL(accountPath.callback, browserOrigin);
    const state = oidc.randomState();
    const random = oidc.randomNonce();
    const verifier = oidc.randomPKCECodeVerifier();
    const nonce = await bindToServer(accountServer(), random);
    const url = oidc.buildAuthorizationUrl(config, {
      response_type: "code",
      redirect_uri: redirect.href,
      scope: "openid profile email",
      state,
      nonce,
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: "S256",
    });
    if (signal.aborted) throw new AccountInputError("Provider sign-in was canceled.");
    popup.location.replace(url.href);
    const redirectResponse = await waitForCallback(popup, redirect, signal);
    const tokens = await oidc.authorizationCodeGrant(config, redirectResponse, {
      expectedNonce: nonce,
      expectedState: state,
      pkceCodeVerifier: verifier,
      idTokenExpected: true,
    });
    const body = oidcSessionRequestSchema.parse({ idToken: tokens.id_token, nonce: random });
    return {
      kind: "session",
      session: signInBodySchema.parse(await accountPost(signal)(authRoutes.oidcSession, body)).data,
    } as const;
  } finally {
    popup.close();
  }
}
