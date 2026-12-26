import { useSyncExternalStore } from "react";

export const accountPath = {
  root: "/auth/*",
  signIn: "/auth/sign-in",
  recover: "/auth/recover",
  enroll: "/auth/enroll",
  email: "/auth/email",
  callback: "/auth/callback",
};

export const browserOrigin = new URL(
  import.meta.env.PUBLIC_ACCOUNT_ORIGIN ?? "http://localhost:4000"
).origin;

type Landing = { path: string; token?: string };

function captureLanding(): Landing | undefined {
  const { pathname, hash, origin } = window.location;
  const paths = [accountPath.recover, accountPath.enroll, accountPath.email];
  if (!hash || !paths.includes(pathname)) return;
  window.history.replaceState(window.history.state, "", pathname);
  if (origin !== browserOrigin) return { path: pathname };

  const fragment = hash.slice(1);
  const tokens = new URLSearchParams(fragment).getAll("token");
  const token = pathname === accountPath.enroll ? fragment : tokens.length === 1 ? tokens[0] : "";
  return { path: pathname, token: token && /^[A-Za-z0-9_-]+$/.test(token) ? token : undefined };
}

let landing = captureLanding();
let revision = 0;
const listeners = new Set<() => void>();

window.addEventListener("hashchange", () => {
  const next = captureLanding();
  if (!next) return;
  landing = next;
  revision += 1;
  for (const listener of listeners) listener();
});

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLandingRevision() {
  return useSyncExternalStore(subscribe, () => revision);
}

export function readLanding(path: string): Landing | undefined {
  return landing?.path === path ? landing : undefined;
}

export function forgetLanding() {
  landing = undefined;
}
