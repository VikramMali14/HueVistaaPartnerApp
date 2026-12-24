import type { TokenManager } from "@/auth/token-manager";
import { t } from "@/i18n";

import { ApiError } from "./errors";
import type { ErrorBody } from "./types";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  method?: Method;
  /** Sent as JSON. */
  body?: unknown;
  /** Sent as multipart/form-data (uploads). Takes precedence over `body`. */
  form?: FormData;
  query?: Record<string, QueryValue>;
  /** Send the Bearer token and refresh on 401. Default true. */
  auth?: boolean;
  /** Default 20 s. Give uploads more. */
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export interface ApiClient {
  request<T>(path: string, options?: RequestOptions): Promise<T>;
}

export interface ApiClientDeps {
  baseUrl: string;
  tokens: Pick<TokenManager, "accessToken" | "hasSession" | "refreshOnce">;
  fetchImpl?: typeof fetch;
  defaultTimeoutMs?: number;
}

function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): string {
  const url = `${baseUrl}/${path.replace(/^\/+/, "")}`;
  if (!query) return url;
  const pairs = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  return pairs.length ? `${url}?${pairs.join("&")}` : url;
}

/** What came back, read to its end. */
interface Answer {
  status: number;
  ok: boolean;
  type: string;
  text: string;
}

function readError({ status, text }: Answer): ApiError {
  let body: ErrorBody = {};
  try {
    body = (JSON.parse(text) as ErrorBody | null) ?? {};
  } catch {
    // Not JSON — a proxy page or an empty body.
  }
  // Only `message` is written for people. `error` is the status phrase ("Bad Request"),
  // and a made-up "Request failed (400)" would reach the screen — so with no message the
  // error carries none, and messageFor() says something in the app's own words.
  const message = typeof body.message === "string" ? body.message.trim() : "";
  return new ApiError("http", status, message, body.fieldErrors, body.code, typeof body.reason === "string" ? body.reason : undefined);
}

function readBody<T>({ status, type, text }: Answer): T {
  if (status === 204) return undefined as T;
  if (!type.includes("json")) return (text || undefined) as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    // Cut off on the way (a phone's fetch hands over whatever had come, even nothing), or a
    // proxy's page wearing a JSON content type.
    throw new ApiError("http", status, t("errors.unreadable"));
  }
}

export function createApiClient(deps: ApiClientDeps): ApiClient {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const defaultTimeout = deps.defaultTimeoutMs ?? 20_000;

  /**
   * One try, answered in full or given up on. The time covers the whole answer: a phone's fetch
   * resolves as soon as one begins and has no limit of its own, so an answer that stalled half-way,
   * where the signal is weak, would keep the page waiting for good. Nor is it left to the fetch to
   * notice that it was stopped.
   */
  async function send(path: string, options: RequestOptions, token: string | null): Promise<Answer> {
    const headers: Record<string, string> = { Accept: "application/json", ...options.headers };
    let body: BodyInit | undefined;
    if (options.form) {
      body = options.form;
    } else if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.body);
    }
    if (token) headers.Authorization = `Bearer ${token}`;

    const controller = new AbortController();
    const ask = async (): Promise<Answer> => {
      let status = 0;
      try {
        const res = await fetchImpl(buildUrl(deps.baseUrl, path, options.query), {
          method: options.method ?? (body ? "POST" : "GET"),
          headers,
          body,
          signal: controller.signal,
        });
        status = res.status;
        return { status, ok: res.ok, type: res.headers.get("content-type") ?? "", text: await res.text() };
      } catch (err) {
        throw new ApiError("network", status, err instanceof Error ? err.message : "Network error");
      }
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new ApiError("timeout", 0, "Request timed out"));
        controller.abort();
      }, options.timeoutMs ?? defaultTimeout);
    });
    try {
      return await Promise.race([ask(), late]);
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
      const useAuth = options.auth !== false;
      const used = useAuth ? deps.tokens.accessToken : null;
      let res = await send(path, options, used);

      if (res.status === 401 && useAuth && deps.tokens.hasSession()) {
        // Another request may already have refreshed while this one was in flight —
        // then just retry with the new token instead of refreshing a second time.
        const current = deps.tokens.accessToken;
        const fresh = current && current !== used ? current : await deps.tokens.refreshOnce();
        if (fresh) res = await send(path, options, fresh);
      }

      if (!res.ok) throw readError(res);
      return readBody<T>(res);
    },
  };
}
