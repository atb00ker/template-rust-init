import {
  authRoutes,
  bindToServer,
  codeForServer,
  emailSetupRequestSchema,
  emailStartBodySchema,
  emailStartRequestSchema,
  emailVerifyRequestSchema,
  forwardSetupRequestSchema,
  type MfaChallengeResponse,
  mfaChallengeBodySchema,
  mfaVerifyRequestSchema,
  newPasswordSchema,
  oidcSetupRequestSchema,
  opaqueLoginFinishRequestSchema,
  opaqueLoginStartBodySchema,
  opaqueLoginStartRequestSchema,
  opaqueRegisterFinishRequestSchema,
  opaqueRegisterStartBodySchema,
  opaqueRegisterStartRequestSchema,
  passkeyBeginBodySchema,
  passkeyFinishRequestSchema,
  redeemPasswordRecovery,
  type SignInResponse,
  setupStatusBodySchema,
  signInBodySchema,
  totpBeginRequestSchema,
  totpConfirmRequestSchema,
  totpSetupBodySchema,
  userBodySchema,
  webauthnBeginRequestSchema,
  webauthnRequestBodySchema,
  webauthnVerifyRequestSchema,
} from "@rsauth/contracts";
import * as opaque from "@serenity-kit/opaque";
import {
  AccountInputError,
  accountPost,
  accountRequest,
  accountServer,
} from "@web/account/request";

export type SignInMethod = "password" | "email" | "passkey" | "oidc" | "forward";

export type SignInResult =
  | { kind: "session"; session: SignInResponse; exportKey?: string }
  | { kind: "challenge"; challenge: MfaChallengeResponse; exportKey?: string };

function signInResult(
  response: { status: number; body: unknown },
  exportKey?: string
): SignInResult {
  return response.status === 202
    ? { kind: "challenge", challenge: mfaChallengeBodySchema.parse(response.body).data, exportKey }
    : { kind: "session", session: signInBodySchema.parse(response.body).data, exportKey };
}

export async function readAccountSetup(signal?: AbortSignal) {
  const response = await accountRequest(authRoutes.setup, { signal });
  return setupStatusBodySchema.parse(response.body).data;
}

export async function signInPassword(username: string, password: string, signal: AbortSignal) {
  await opaque.ready;
  const post = accountPost(signal);
  const started = opaque.client.startLogin({ password });
  const reply = opaqueLoginStartBodySchema.parse(
    await post(
      authRoutes.opaqueLoginStart,
      opaqueLoginStartRequestSchema.parse({
        username,
        credentialRequest: started.startLoginRequest,
      })
    )
  ).data;
  const login = opaque.client.finishLogin({
    clientLoginState: started.clientLoginState,
    loginResponse: reply.credentialResponse,
    password,
  });
  if (!login) throw new AccountInputError("Invalid username or password.");
  const body = opaqueLoginFinishRequestSchema.parse({
    login: reply.login,
    credentialFinalization: login.finishLoginRequest,
    serverProof: await bindToServer(accountServer(), login.sessionKey),
  });
  return signInResult(
    await accountRequest(authRoutes.opaqueLoginFinish, { body, signal }),
    login.exportKey
  );
}

export async function registerFirstAccount(
  username: string,
  displayName: string,
  password: string,
  setupToken: string,
  signal: AbortSignal
) {
  newPasswordSchema.parse(password);
  await opaque.ready;
  const post = accountPost(signal);
  const { clientRegistrationState, registrationRequest } = opaque.client.startRegistration({
    password,
  });
  const start = opaqueRegisterStartBodySchema.parse(
    await post(
      authRoutes.opaqueRegisterStart,
      opaqueRegisterStartRequestSchema.parse({ username, registrationRequest })
    )
  ).data;
  const { registrationRecord, exportKey } = opaque.client.finishRegistration({
    clientRegistrationState,
    registrationResponse: start.registrationResponse,
    password,
  });
  const body = opaqueRegisterFinishRequestSchema.parse({
    registration: start.registration,
    registrationRecord,
    displayName,
    setupToken,
  });
  return signInResult(
    await accountRequest(authRoutes.opaqueRegisterFinish, { body, signal }),
    exportKey
  );
}

export async function requestSignInEmail(email: string, signal: AbortSignal) {
  return emailStartBodySchema.parse(
    await accountPost(signal)(authRoutes.emailStart, emailStartRequestSchema.parse({ email }))
  ).data;
}

export async function bindMailCode(entered: string) {
  const code = await codeForServer(accountServer(), entered);
  if (!code)
    throw new AccountInputError("Check the code and make sure it was sent for this server.");
  return code;
}

export async function redeemRecoveryProof(
  proof: { email: string; code: string } | { token: string },
  signal: AbortSignal
) {
  const request = "code" in proof ? { ...proof, code: await bindMailCode(proof.code) } : proof;
  return redeemPasswordRecovery(accountPost(signal), request);
}

export async function signInEmail(
  proof: { email: string; code: string } | { token: string },
  signal: AbortSignal
) {
  return signInResult(
    await accountRequest(authRoutes.emailVerify, {
      body: emailVerifyRequestSchema.parse(proof),
      signal,
    })
  );
}

export async function signInForward(signal: AbortSignal) {
  return signInResult(
    await accountRequest(authRoutes.forwardSession, { method: "POST", forward: true, signal })
  );
}

export async function signInSecondFactor(challenge: string, code: string, signal: AbortSignal) {
  const body = mfaVerifyRequestSchema.parse({ challenge, code });
  return signInBodySchema.parse(await accountPost(signal)(authRoutes.mfaVerify, body)).data;
}

export async function beginAuthenticator(challenge: string, signal: AbortSignal) {
  const body = totpBeginRequestSchema.parse({ challenge });
  return totpSetupBodySchema.parse(await accountPost(signal)(authRoutes.totpBegin, body)).data;
}

export async function confirmAuthenticator(challenge: string, code: string, signal: AbortSignal) {
  const body = totpConfirmRequestSchema.parse({ challenge, code });
  return signInBodySchema.parse(await accountPost(signal)(authRoutes.totpConfirm, body)).data;
}

async function askForPasskey(options: PublicKeyCredentialRequestOptionsJSON, signal: AbortSignal) {
  if (!globalThis.PublicKeyCredential?.parseRequestOptionsFromJSON) {
    throw new AccountInputError(
      "This browser cannot use security keys. Try a supported browser or another sign-in method."
    );
  }
  const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON({
    ...options,
    challenge: await bindToServer(accountServer(), options.challenge),
  });
  const credential = await navigator.credentials.get({ publicKey, signal });
  if (!(credential instanceof PublicKeyCredential))
    throw new AccountInputError("No security key was selected.");
  return credential.toJSON();
}

export async function signInPasskey(signal: AbortSignal) {
  const post = accountPost(signal);
  const { options, token } = passkeyBeginBodySchema.parse(
    await post(authRoutes.passkeyBegin, {})
  ).data;
  const credential = await askForPasskey(options, signal);
  const body = passkeyFinishRequestSchema.parse({ token, credential });
  return {
    kind: "session",
    session: signInBodySchema.parse(await post(authRoutes.passkeyFinish, body)).data,
  } as const;
}

export async function secondFactorKey(challenge: string, signal: AbortSignal) {
  const post = accountPost(signal);
  const options = webauthnRequestBodySchema.parse(
    await post(authRoutes.webauthnBegin, webauthnBeginRequestSchema.parse({ challenge }))
  ).data;
  const credential = await askForPasskey(options, signal);
  const body = webauthnVerifyRequestSchema.parse({ challenge, credential });
  return signInBodySchema.parse(await post(authRoutes.webauthnFinish, body)).data;
}

const providerSetup = {
  email: [authRoutes.emailSetup, emailSetupRequestSchema],
  oidc: [authRoutes.oidcSetup, oidcSetupRequestSchema],
  forward: [authRoutes.forwardSetup, forwardSetupRequestSchema],
} as const;

export function hasProviderSetup(method: SignInMethod): method is keyof typeof providerSetup {
  return Object.hasOwn(providerSetup, method);
}

export async function promoteFirstAdministrator(
  method: keyof typeof providerSetup,
  session: SignInResponse,
  setupToken: string,
  signal: AbortSignal
) {
  const [route, schema] = providerSetup[method];
  const response = await accountRequest(route, {
    body: schema.parse({ setupToken }),
    token: session.token,
    signal,
  });
  return { ...session, user: userBodySchema.parse(response.body).data };
}
