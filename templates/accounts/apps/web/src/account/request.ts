import { errorResponseSchema, retryAfterSecs } from "@rsauth/contracts";
import { API_URL } from "@web/config";

export function accountServer() {
  const url = new URL(API_URL);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new AccountInputError("The account server needs a trusted HTTPS origin.");
  }
  return url.origin;
}

export class AccountInputError extends Error {}

export class AccountError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly wait?: number
  ) {
    super(message);
  }
}

type Request = {
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
  method?: "GET" | "POST";
  forward?: boolean;
};

function rejected(response: Response, body: unknown) {
  const error = errorResponseSchema.safeParse(body);
  const retry = response.headers.get("Retry-After");
  const wait = retry && /^\d+$/.test(retry) ? Number(retry) : undefined;
  return new AccountError(
    error.success ? error.data.error : "The account service could not complete the request.",
    response.status,
    error.data?.code,
    (error.success ? retryAfterSecs(error.data) : undefined) ?? wait
  );
}

export async function accountRequest(path: string, options: Request = {}) {
  const headers = new Headers();
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  if (options.token) headers.set("Authorization", `Bearer ${options.token}`);
  const response = await fetch(`${accountServer()}/api${path}`, {
    method: options.method ?? (options.body === undefined ? "GET" : "POST"),
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
    credentials: options.forward ? "include" : "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal: options.signal,
  });

  if (response.status === 204) return { status: response.status, body: undefined };
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) throw rejected(response, body);
  return { status: response.status, body };
}

export function accountPost(signal?: AbortSignal) {
  return async (path: string, body: unknown) =>
    (await accountRequest(path, { method: "POST", body, signal })).body;
}
