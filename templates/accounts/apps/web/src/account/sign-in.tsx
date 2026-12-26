import type {
  MfaChallengeResponse,
  SetupStatusResponse,
  SignInResponse,
  TotpSetupResponse,
} from "@rsauth/contracts";
import {
  beginAuthenticator,
  bindMailCode,
  confirmAuthenticator,
  hasProviderSetup,
  promoteFirstAdministrator,
  readAccountSetup,
  registerFirstAccount,
  requestSignInEmail,
  type SignInMethod,
  type SignInResult,
  secondFactorKey,
  signInEmail,
  signInForward,
  signInPasskey,
  signInPassword,
  signInSecondFactor,
} from "@web/account/client";
import {
  AccountCard,
  AccountField,
  AccountLoading,
  AccountProblem,
  useAccountAction,
  useAccountSetup,
} from "@web/account/controls";
import { signInOidc } from "@web/account/oidc";
import { accountPath, forgetLanding, readLanding, useLandingRevision } from "@web/account/paths";
import { RecoveryHelp } from "@web/account/recovery";
import { useAccount } from "@web/account/session";
import Button from "@web/components/Button/Button";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link, Navigate } from "react-router-dom";

type SignInStep =
  | { kind: "methods" }
  | { kind: "email" }
  | { kind: "email-code"; email: string }
  | { kind: "challenge"; challenge: MfaChallengeResponse; method: SignInMethod; exportKey?: string }
  | { kind: "administrator"; session: SignInResponse; method: "email" | "oidc" | "forward" };

function AuthenticatorStep({
  challenge,
  busy,
  error,
  run,
  finish,
}: {
  challenge: MfaChallengeResponse;
  busy: boolean;
  error?: string;
  run: (action: (signal: AbortSignal) => Promise<void>) => Promise<void>;
  finish: (session: SignInResponse, signal: AbortSignal) => Promise<void>;
}) {
  const [setup, setSetup] = useState<TotpSetupResponse>();
  if (!setup)
    return (
      <div className="space-y-4">
        <p>This account needs a second factor. Set up an authenticator app to continue.</p>
        <AccountProblem message={error} />
        <Button
          disabled={busy}
          onClick={() =>
            void run(async (signal) => {
              const value = await beginAuthenticator(challenge.challenge, signal);
              if (!signal.aborted) setSetup(value);
            })
          }
        >
          Set Up Authenticator
        </Button>
      </div>
    );
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const code = String(new FormData(event.currentTarget).get("code") ?? "");
        event.currentTarget.reset();
        void run(async (signal) =>
          finish(await confirmAuthenticator(challenge.challenge, code, signal), signal)
        );
      }}
    >
      <p className="text-sm">
        Enter this setup key in your authenticator app, then enter the code it gives you.
      </p>
      <p className="break-all font-mono text-sm">{setup.secret}</p>
      <AccountField
        label="Authenticator Code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        required
      />
      <AccountProblem message={error} />
      <Button type="submit" disabled={busy}>
        Verify
      </Button>
    </form>
  );
}

type CompleteSignIn = (
  result: SignInResult,
  method: SignInMethod,
  signal: AbortSignal,
  setup?: SetupStatusResponse
) => Promise<void>;

function VerifySignIn({
  step,
  setup,
  action,
  buttonBack,
  whenSignedIn,
}: {
  step: Extract<SignInStep, { kind: "challenge" }>;
  setup: SetupStatusResponse;
  action: ReturnType<typeof useAccountAction>;
  buttonBack: ReactNode;
  whenSignedIn: CompleteSignIn;
}) {
  const { challenge, method, exportKey } = step;
  const finish = (session: SignInResponse, signal: AbortSignal) =>
    whenSignedIn({ kind: "session", session, exportKey }, method, signal);
  const code = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("code") ?? "");
    event.currentTarget.reset();
    void action.run(async (signal) =>
      finish(await signInSecondFactor(challenge.challenge, value, signal), signal)
    );
  };
  const hasCode = challenge.factors.includes("totp") || challenge.factors.includes("recovery_code");
  return (
    <AccountCard
      title={
        challenge.status === "mfa_enrollment_required"
          ? "Set Up Authenticator"
          : "Verify Your Sign In"
      }
    >
      <div className="space-y-4">
        {challenge.status === "mfa_enrollment_required" ? (
          <AuthenticatorStep
            challenge={challenge}
            busy={action.busy}
            error={action.error}
            finish={finish}
            run={action.run}
          />
        ) : (
          <>
            {hasCode && (
              <form className="space-y-4" onSubmit={code}>
                {challenge.factors.includes("recovery_code") && (
                  <p className="text-sm">
                    You can enter a second-factor recovery code saved before you lost your
                    authenticator. Each code works once. Generate replacements through your app's
                    account security settings after signing in, where available.
                  </p>
                )}
                <AccountField
                  label={
                    challenge.factors.includes("recovery_code")
                      ? "Authenticator or Recovery Code"
                      : "Authenticator Code"
                  }
                  name="code"
                  autoComplete="one-time-code"
                  required
                />
                <Button type="submit" disabled={action.busy}>
                  Verify
                </Button>
              </form>
            )}
            {challenge.factors.includes("webauthn") && (
              <Button
                variant={hasCode ? "white" : "blue"}
                disabled={action.busy}
                onClick={() =>
                  void action.run(async (signal) => {
                    await finish(await secondFactorKey(challenge.challenge, signal), signal);
                  })
                }
              >
                Use Security Key
              </Button>
            )}
            <AccountProblem message={action.error} />
            <details className="text-sm">
              <summary className="mb-2 cursor-pointer">Lost Your Second Factor?</summary>
              <RecoveryHelp setup={setup} mfa />
            </details>
          </>
        )}
        {buttonBack}
      </div>
    </AccountCard>
  );
}

function EmailSignIn({
  step,
  onCode,
  action,
  buttonBack,
  whenSignedIn,
}: {
  step: Extract<SignInStep, { kind: "email" | "email-code" }>;
  onCode: (email: string) => void;
  action: ReturnType<typeof useAccountAction>;
  buttonBack: ReactNode;
  whenSignedIn: CompleteSignIn;
}) {
  const emailStep = step.kind === "email";
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = emailStep ? String(fields.get("email") ?? "") : step.email;
    const code = String(fields.get("code") ?? "");
    if (!emailStep) event.currentTarget.reset();
    void action.run(async (signal) => {
      if (emailStep) {
        await requestSignInEmail(email, signal);
        if (!signal.aborted) onCode(email);
      } else {
        const bound = await bindMailCode(code);
        await whenSignedIn(await signInEmail({ email, code: bound }, signal), "email", signal);
      }
    });
  };
  return (
    <AccountCard title={emailStep ? "Sign In by Email" : "Check Your Email"}>
      <form className="space-y-4" onSubmit={submit}>
        {emailStep ? (
          <AccountField
            label="Email Address"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        ) : (
          <>
            <p className="text-sm">
              If email sign-in is available for this address, a sign-in code is on its way.
            </p>
            <AccountField label="Sign-In Code" name="code" autoComplete="one-time-code" required />
          </>
        )}
        <AccountProblem message={action.error} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={action.busy}>
            {emailStep ? "Send Sign-In Email" : "Continue"}
          </Button>
          {buttonBack}
        </div>
      </form>
    </AccountCard>
  );
}

function PrimarySignIn({
  setup,
  onEmail,
  action,
  whenSignedIn,
}: {
  setup: SetupStatusResponse;
  onEmail: () => void;
  action: ReturnType<typeof useAccountAction>;
  whenSignedIn: CompleteSignIn;
}) {
  const first = setup.needsSetup && setup.methods.includes("password");
  const passwordForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const field = (name: string) => String(fields.get(name) ?? "");
    const username = field("username");
    const password = field("password");
    const token = field("setupToken");
    const name = field("displayName");
    event.currentTarget.reset();
    void action.run(async (signal) => {
      const result = first
        ? await registerFirstAccount(username, name, password, token, signal)
        : await signInPassword(username, password, signal);
      await whenSignedIn(result, "password", signal);
    });
  };
  const oidc = setup.oidc;
  return (
    <AccountCard title={first ? "Set Up Account" : "Sign In"}>
      <div className="space-y-4">
        {setup.methods.includes("password") && (
          <form className="space-y-4" onSubmit={passwordForm}>
            <AccountField label="Username" name="username" autoComplete="username" required />
            {first && (
              <AccountField label="Display Name" name="displayName" autoComplete="name" required />
            )}
            <AccountField
              label="Password"
              name="password"
              type="password"
              autoComplete={first ? "new-password" : "current-password"}
              required
            />
            {first && (
              <AccountField
                label="Setup Token"
                name="setupToken"
                type="password"
                autoComplete="off"
                required
              />
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={action.busy}>
                {first ? "Create Administrator" : "Sign In"}
              </Button>
              {!first && setup.passwordRecovery && (
                <Link to={accountPath.recover} className="text-sm text-blue-800 underline">
                  Forgot password?
                </Link>
              )}
            </div>
          </form>
        )}
        <div className="flex flex-wrap gap-2">
          {setup.methods.includes("email") && (
            <Button
              variant="white"
              disabled={action.busy}
              onClick={() => {
                action.clear();
                onEmail();
              }}
            >
              Sign In by Email
            </Button>
          )}
          {setup.methods.includes("passkey") && (
            <Button
              variant="white"
              disabled={action.busy}
              onClick={() =>
                void action.run(async (signal) =>
                  whenSignedIn(await signInPasskey(signal), "passkey", signal)
                )
              }
            >
              Use Passkey
            </Button>
          )}
          {setup.methods.includes("oidc") && oidc && (
            <Button
              variant="white"
              disabled={action.busy}
              onClick={() =>
                void action.run(async (signal) =>
                  whenSignedIn(
                    await signInOidc(oidc, signal),
                    "oidc",
                    signal,
                    await readAccountSetup(signal)
                  )
                )
              }
            >
              Continue with {oidc.name}
            </Button>
          )}
          {setup.methods.includes("forward") && (
            <Button
              variant="white"
              disabled={action.busy}
              onClick={() =>
                void action.run(async (signal) =>
                  whenSignedIn(await signInForward(signal), "forward", signal)
                )
              }
            >
              Continue with Identity Provider
            </Button>
          )}
        </div>
        <AccountProblem message={action.error} />
        {!first && (
          <details className="text-sm">
            <summary className="mb-2 cursor-pointer">Having Trouble Signing In?</summary>
            <RecoveryHelp setup={setup} />
          </details>
        )}
      </div>
    </AccountCard>
  );
}

export function SignInPage(props: { fromEmail?: boolean }) {
  const revision = useLandingRevision();
  return <SignInPageFlow key={revision} {...props} />;
}

function SignInPageFlow({ fromEmail = false }: { fromEmail?: boolean }) {
  const [incoming] = useState(() => (fromEmail ? readLanding(accountPath.email) : undefined));
  const invalidLanding = !!incoming && !incoming.token;
  const { setup, retry, error } = useAccountSetup(!invalidLanding);
  const { account, accept } = useAccount();
  const [step, setStep] = useState<SignInStep>({ kind: "methods" });
  const action = useAccountAction();

  if (invalidLanding)
    return (
      <AccountCard title="Link Unavailable">
        <p>Open the original link on the trusted sign-in site or request a new one.</p>
        <Link
          to={accountPath.signIn}
          className="mt-4 inline-block text-blue-800 underline"
          onClick={forgetLanding}
        >
          Back to Sign In
        </Link>
      </AccountCard>
    );
  if (account) return <Navigate to="/" replace />;
  if (!setup) return <AccountLoading error={error} retry={retry} />;

  const whenSignedIn = async (
    result: SignInResult,
    method: SignInMethod,
    signal: AbortSignal,
    currentSetup: SetupStatusResponse = setup
  ) => {
    if (signal.aborted) return;
    forgetLanding();
    if (result.kind === "challenge") {
      setStep({
        kind: "challenge",
        method,
        challenge: result.challenge,
        exportKey: result.exportKey,
      });
      return;
    }
    if (currentSetup.needsSetup && hasProviderSetup(method)) {
      setStep({ kind: "administrator", session: result.session, method });
      return;
    }
    await accept(result.session, result.exportKey, signal);
  };

  const back = () => {
    forgetLanding();
    action.clear();
    setStep({ kind: "methods" });
  };
  const buttonBack = (
    <Button variant="white" disabled={action.pending} onClick={back}>
      Back to Sign In
    </Button>
  );

  if (step.kind === "administrator") {
    const submit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const token = String(new FormData(event.currentTarget).get("setupToken") ?? "");
      event.currentTarget.reset();
      void action.run(async (signal) => {
        const ready = await promoteFirstAdministrator(step.method, step.session, token, signal);
        await accept(ready, undefined, signal);
      });
    };
    return (
      <AccountCard title="Set Up Account">
        <form className="space-y-4" onSubmit={submit}>
          <AccountField
            label="Setup Token"
            name="setupToken"
            type="password"
            autoComplete="off"
            required
          />
          <AccountProblem message={action.error} />
          <Button type="submit" disabled={action.busy}>
            Create Administrator
          </Button>
          {buttonBack}
        </form>
      </AccountCard>
    );
  }
  if (step.kind === "challenge") {
    return (
      <VerifySignIn
        step={step}
        setup={setup}
        action={action}
        buttonBack={buttonBack}
        whenSignedIn={whenSignedIn}
      />
    );
  }
  if (step.kind === "methods" && incoming?.token && readLanding(accountPath.email)) {
    const token = incoming.token;
    return (
      <AccountCard
        title={setup.methods.includes("email") ? "Continue Sign-In" : "Sign-In Link Unavailable"}
      >
        <div className="space-y-4">
          {setup.methods.includes("email") && (
            <Button
              disabled={action.busy}
              onClick={() =>
                void action.run(async (signal) => {
                  await whenSignedIn(await signInEmail({ token }, signal), "email", signal);
                })
              }
            >
              Continue
            </Button>
          )}
          <AccountProblem message={action.error} />
          <Link
            to={accountPath.signIn}
            className="block text-blue-800 underline"
            onClick={forgetLanding}
          >
            Back to Sign In
          </Link>
        </div>
      </AccountCard>
    );
  }

  if (step.kind === "email" || step.kind === "email-code") {
    return (
      <EmailSignIn
        step={step}
        onCode={(email) => setStep({ kind: "email-code", email })}
        action={action}
        buttonBack={buttonBack}
        whenSignedIn={whenSignedIn}
      />
    );
  }
  return (
    <PrimarySignIn
      setup={setup}
      onEmail={() => setStep({ kind: "email" })}
      action={action}
      whenSignedIn={whenSignedIn}
    />
  );
}
