import type { SetupStatusResponse } from "@rsauth/contracts";
import { readAccountSetup } from "@web/account/client";
import { AccountError, AccountInputError } from "@web/account/request";
import Button from "@web/components/Button/Button";
import { PageTitle } from "@web/components/Layout/PageTitle";
import {
  type InputHTMLAttributes,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { ZodError } from "zod";

export function AccountCard({ title, children }: { title: string; children: ReactNode }) {
  const focusHeading = useCallback((heading: HTMLHeadingElement | null) => heading?.focus(), []);
  return (
    <div className="mx-auto mt-8 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <PageTitle page={title} />
      <h1
        className="mb-5 text-2xl font-bold focus:outline-none"
        key={title}
        tabIndex={-1}
        ref={focusHeading}
      >
        {title}
      </h1>
      {children}
    </div>
  );
}

export function AccountField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId();
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium" htmlFor={id}>
        {label}
      </label>
      <input
        {...props}
        id={id}
        className="w-full rounded-md border border-slate-400 px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-blue-600"
      />
    </div>
  );
}

export function AccountProblem({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="text-sm text-red-800">
      {message}
    </p>
  ) : null;
}

function explainError(error: unknown) {
  if (error instanceof AccountError || error instanceof AccountInputError) return error.message;
  if (error instanceof ZodError)
    return error.issues[0]?.message ?? "Check your entry and try again.";
  if (error instanceof DOMException && error.name === "NotAllowedError")
    return "The security key request was canceled.";
  return "Could not complete the request. Check your connection and try again.";
}

export function useClock(active: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [active]);
  return now;
}

function actionProblem(caught: unknown) {
  const message = explainError(caught);
  if (!(caught instanceof AccountError)) return { message, retryAt: 0 };
  return {
    message,
    status: caught.status,
    retryAt: caught.wait ? Date.now() + caught.wait * 1000 : 0,
  };
}

export function useAccountAction() {
  const request = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<ReturnType<typeof actionProblem>>();
  const retryAt = problem?.retryAt ?? 0;
  const now = useClock(retryAt > Date.now());
  const wait = Math.max(0, Math.ceil((retryAt - Math.max(now, Date.now())) / 1000));

  useEffect(() => () => request.current?.abort(), []);

  const run = async (action: (signal: AbortSignal) => Promise<void>) => {
    if (request.current || retryAt > Date.now()) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setProblem(undefined);
    try {
      await action(controller.signal);
    } catch (caught) {
      if (!controller.signal.aborted) setProblem(actionProblem(caught));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  };

  return {
    run,
    pending,
    busy: pending || wait > 0,
    error: wait > 0 ? `${problem?.message} Try again in ${wait} seconds.` : problem?.message,
    status: problem?.status,
    clear: () => setProblem(undefined),
  };
}

export function useAccountSetup(enabled = true) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    attempt: number;
    setup?: SetupStatusResponse;
    error?: string;
  }>();
  useEffect(() => {
    if (!enabled) return;
    const request = new AbortController();
    readAccountSetup(request.signal).then(
      (setup) => {
        if (!request.signal.aborted) setResult({ attempt, setup });
      },
      (failure: unknown) => {
        if (!request.signal.aborted) setResult({ attempt, error: explainError(failure) });
      }
    );
    return () => request.abort();
  }, [attempt, enabled]);

  const latest = result?.attempt === attempt ? result : undefined;
  return {
    setup: latest?.setup,
    error: latest?.error,
    retry: () => setAttempt((next) => next + 1),
  };
}

export function AccountLoading({ error, retry }: { error?: string; retry: () => void }) {
  return (
    <AccountCard title="Account Access">
      {error ? (
        <div className="space-y-3">
          <AccountProblem message={error} />
          <Button onClick={retry}>Try Again</Button>
        </div>
      ) : (
        <p role="status">Connecting to the account server…</p>
      )}
    </AccountCard>
  );
}
