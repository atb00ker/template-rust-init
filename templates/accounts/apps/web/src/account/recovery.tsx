import {
  type EnrollmentResponse,
  enrollPassword,
  type PasswordSetResponse,
  type SetupStatusResponse,
  startPasswordRecovery,
} from "@rsauth/contracts";
import * as opaque from "@serenity-kit/opaque";
import { redeemRecoveryProof } from "@web/account/client";
import {
  AccountCard,
  AccountField,
  AccountLoading,
  AccountProblem,
  useAccountAction,
  useAccountSetup,
  useClock,
} from "@web/account/controls";
import { accountPath, forgetLanding, readLanding, useLandingRevision } from "@web/account/paths";
import { accountPost } from "@web/account/request";
import { useAccount } from "@web/account/session";
import Button from "@web/components/Button/Button";
import { type FormEvent, useState } from "react";
import { Link } from "react-router-dom";

type RecoveryStep =
  | { kind: "email" }
  | { kind: "code"; email: string; sentAt: number; expires: number; resend: number }
  | { kind: "link"; token: string }
  | { kind: "password"; token: string; access?: EnrollmentResponse }
  | { kind: "done"; access: PasswordSetResponse };

const back = (
  <Link className="text-sm text-blue-800 underline" to={accountPath.signIn} onClick={forgetLanding}>
    Back to Sign In
  </Link>
);

export function RecoveryHelp({
  setup,
  mfa = false,
}: {
  setup: SetupStatusResponse;
  mfa?: boolean;
}) {
  const external = setup.methods.some(
    (method) => !["password", "email", "passkey"].includes(method)
  );
  const options = [
    setup.methods.includes("email")
      ? "If email sign-in is available to you, request a new sign-in code."
      : null,
    setup.methods.includes("passkey")
      ? "If you have another registered passkey, try signing in with it."
      : null,
    external
      ? "For a managed account, ask your identity provider for help restoring access."
      : null,
    setup.administratorPasswordEnrollment && !mfa
      ? "Your administrator may be able to issue an enrollment link after verifying your identity."
      : null,
    setup.administratorMfaReset && mfa
      ? "Your administrator may be able to reset your second factor after verifying your identity."
      : null,
  ].filter(Boolean);
  return (
    <div className="space-y-2 text-sm text-slate-700">
      {options.map((option) => (
        <p key={option}>{option}</p>
      ))}
      <p>If you have no supported proof or approved help, account recovery is unavailable.</p>
    </div>
  );
}

function AccessNotice({ access }: { access: PasswordSetResponse | EnrollmentResponse }) {
  return (
    <div className="space-y-2 text-sm text-slate-700">
      {!!access.passkeysEnded && (
        <p>
          {access.passkeysEnded} sign-in{" "}
          {access.passkeysEnded === 1 ? "passkey was" : "passkeys were"} removed. Register
          replacements in account security after you sign in.
        </p>
      )}
      {access.signInEmail && <p>Email sign-in is still available at {access.signInEmail}.</p>}
      {access.contentNeedsKey ? (
        <p>
          Encrypted data requires an existing unlock method, such as a recovery key or an unlocked
          device. If your old password unlocked data, replace its stale password slot after
          unlocking with another method.
        </p>
      ) : (
        <p>Your encrypted data stays in place.</p>
      )}
    </div>
  );
}

function NewPassword({
  onPassword,
  busy,
  error,
}: {
  onPassword: (password: string) => void;
  busy: boolean;
  error?: string;
}) {
  const [mismatch, setMismatch] = useState(false);
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");
    if (password !== data.get("confirmation")) {
      setMismatch(true);
      return;
    }
    setMismatch(false);
    event.currentTarget.reset();
    onPassword(password);
  };
  return (
    <form className="space-y-4" onSubmit={send} aria-label="Choose a New Password">
      <AccountField
        label="New Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
      />
      <AccountField
        label="Confirm New Password"
        name="confirmation"
        type="password"
        autoComplete="new-password"
        aria-invalid={mismatch || undefined}
        required
      />
      <AccountProblem message={mismatch ? "The passwords do not match." : error} />
      <Button type="submit" disabled={busy}>
        Set Password
      </Button>
    </form>
  );
}

function initialStep(token: string | undefined, administrator: boolean): RecoveryStep {
  if (!token) return { kind: "email" };
  return administrator ? { kind: "password", token } : { kind: "link", token };
}

function supportsRecovery(setup: SetupStatusResponse, administrator: boolean, token?: string) {
  if (setup.needsSetup) return false;
  return administrator ? setup.administratorPasswordEnrollment && !!token : setup.passwordRecovery;
}

function RecoveryCodeStep({
  step,
  action,
  sendCode,
  redeem,
  reset,
}: {
  step: Extract<RecoveryStep, { kind: "code" }>;
  action: ReturnType<typeof useAccountAction>;
  sendCode: (email: string) => Promise<void>;
  redeem: (proof: { email: string; code: string }) => Promise<void>;
  reset: () => void;
}) {
  const now = useClock(true);
  const clock = Math.max(now, step.sentAt);
  const resend = Math.max(0, Math.ceil((step.resend - clock) / 1000));
  const expires = Math.max(0, Math.ceil((step.expires - clock) / 60_000));
  return (
    <AccountCard title="Check Your Email">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          const code = String(new FormData(event.currentTarget).get("code") ?? "");
          event.currentTarget.reset();
          void redeem({ email: step.email, code });
        }}
      >
        <p className="text-sm text-slate-700">
          If the address is eligible, you'll receive a recovery code and link. Enter the code or
          open the link in your email.
        </p>
        <p className="text-sm">
          {expires
            ? `The code expires in about ${expires} min.`
            : "The code has expired. Request a new email."}
        </p>
        <AccountField
          label="Recovery Code"
          name="code"
          autoComplete="one-time-code"
          maxLength={24}
          required
        />
        <AccountProblem message={action.error} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={action.busy || !expires}>
            Continue
          </Button>
          <Button
            variant="white"
            disabled={action.busy || resend > 0}
            onClick={() => void sendCode(step.email)}
          >
            {resend ? `Resend in ${resend}s` : "Resend Email"}
          </Button>
        </div>
        <button
          type="button"
          className="text-sm text-blue-800 underline"
          disabled={action.pending}
          onClick={reset}
        >
          Use Another Address
        </button>
      </form>
      <div className="mt-4">{back}</div>
    </AccountCard>
  );
}

export function RecoveryPage(props: { administrator?: boolean }) {
  const revision = useLandingRevision();
  return <RecoveryPageFlow key={revision} {...props} />;
}

function RecoveryPageFlow({ administrator = false }: { administrator?: boolean }) {
  const path = administrator ? accountPath.enroll : accountPath.recover;
  const [incoming] = useState(() => readLanding(path));
  const [step, setStep] = useState(() => initialStep(incoming?.token, administrator));
  const wrongLanding = !!incoming && !incoming.token;
  const { setup, error, retry } = useAccountSetup(!wrongLanding);
  const { account, forget } = useAccount();
  const action = useAccountAction();

  if (wrongLanding) {
    return (
      <AccountCard title="Link Unavailable">
        <div className="space-y-4">
          <p>Open the original link on the trusted sign-in site or request a new one.</p>
          {back}
        </div>
      </AccountCard>
    );
  }
  if (!setup) return <AccountLoading error={error} retry={retry} />;
  const recoveryAvailable =
    supportsRecovery(setup, administrator, incoming?.token) && action.status !== 403;
  if (!recoveryAvailable) {
    return (
      <AccountCard title="Recovery Unavailable">
        <div className="space-y-4">
          <AccountProblem message={action.error} />
          <RecoveryHelp setup={setup} mfa={action.status === 403} />
          {back}
        </div>
      </AccountCard>
    );
  }

  const sendCode = (email: string) =>
    action.run(async (signal) => {
      const { expiresInSecs } = await startPasswordRecovery(accountPost(signal), email);
      if (!signal.aborted) {
        const sent = Date.now();
        setStep({
          kind: "code",
          email,
          sentAt: sent,
          expires: sent + expiresInSecs * 1000,
          resend: sent + 30_000,
        });
      }
    });
  const redeem = (proof: { email: string; code: string } | { token: string }) =>
    action.run(async (signal) => {
      const response = await redeemRecoveryProof(proof, signal);
      if (signal.aborted) return;
      forgetLanding();
      if (account?.session.user.id === response.user.id) forget();
      setStep({ kind: "password", token: response.enrollment, access: response });
    });
  const reset = () => {
    forgetLanding();
    action.clear();
    setStep({ kind: "email" });
  };
  switch (step.kind) {
    case "email":
      return (
        <AccountCard title="Recover Your Password">
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void sendCode(String(new FormData(event.currentTarget).get("email") ?? ""));
            }}
          >
            <p className="text-sm text-slate-700">Enter your verified account email address.</p>
            <AccountField
              label="Email Address"
              name="email"
              type="email"
              autoComplete="email"
              required
            />
            <AccountProblem message={action.error} />
            <Button type="submit" disabled={action.busy}>
              Send Recovery Email
            </Button>
          </form>
          <div className="mt-4">{back}</div>
        </AccountCard>
      );
    case "code":
      return (
        <RecoveryCodeStep
          step={step}
          action={action}
          sendCode={sendCode}
          redeem={redeem}
          reset={reset}
        />
      );
    case "link":
      return (
        <AccountCard title="Continue Password Recovery">
          <div className="space-y-4">
            <p>Continue to redeem your recovery link and choose a new password.</p>
            <AccountProblem message={action.error} />
            <div className="flex flex-wrap gap-3">
              <Button disabled={action.busy} onClick={() => void redeem({ token: step.token })}>
                Continue
              </Button>
              <Button variant="white" disabled={action.pending} onClick={reset}>
                Request a New Email
              </Button>
            </div>
            {back}
          </div>
        </AccountCard>
      );
    case "password":
      return (
        <AccountCard title="Choose a New Password">
          <div className="space-y-4">
            {step.access && (
              <>
                <p className="text-sm">
                  Existing sessions were signed out. Your old password still works until you set a
                  new one.
                </p>
                <AccessNotice access={step.access} />
              </>
            )}
            {administrator && (
              <p>Use the enrollment link your administrator sent after verifying your identity.</p>
            )}
            <NewPassword
              busy={action.busy}
              error={action.error}
              onPassword={(password) => {
                void action.run(async (signal) => {
                  await opaque.ready;
                  const updated = await enrollPassword(
                    accountPost(signal),
                    opaque.client,
                    step.token,
                    password
                  );
                  if (signal.aborted) return;
                  forgetLanding();
                  setStep({
                    kind: "done",
                    access: {
                      ...updated,
                      passkeysEnded: updated.passkeysEnded + (step.access?.passkeysEnded ?? 0),
                    },
                  });
                });
              }}
            />
            {!administrator && (
              <button
                type="button"
                className="text-sm text-blue-800 underline"
                disabled={action.pending}
                onClick={reset}
              >
                Request a New Email
              </button>
            )}
            <div>{back}</div>
          </div>
        </AccountCard>
      );
    case "done":
      return (
        <AccountCard title="Password Updated">
          <div className="space-y-4">
            <p role="status">
              Sign in with your new password and complete any required second step.
            </p>
            <AccessNotice access={step.access} />
            <Link
              to={accountPath.signIn}
              className="inline-block rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white"
            >
              Sign In
            </Link>
          </div>
        </AccountCard>
      );
  }
}
