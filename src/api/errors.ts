import { fromServer, t } from "@/i18n";

export type ApiErrorKind = "http" | "network" | "timeout";

/** Every failed API call throws one of these. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** HTTP status; 0 when the request never got an answer. */
  readonly status: number;
  readonly fieldErrors?: Record<string, string>;
  readonly code?: string;
  /** The detail under a code that covers several cases (a Play refusal's reason). */
  readonly reason?: string;

  constructor(
    kind: ApiErrorKind,
    status: number,
    message: string,
    fieldErrors?: Record<string, string>,
    code?: string,
    reason?: string,
  ) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.code = code;
    this.reason = reason;
  }
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}

/** True when trying again might work: no answer, one cut off on the way, a timeout, rate limiting or a 5xx. */
export function isRetryable(err: unknown): boolean {
  if (!isApiError(err)) return false;
  return err.kind !== "http" || err.status < 400 || err.status === 429 || err.status >= 500;
}

/**
 * True when the server read what was asked and said no. Anything else that failed — no answer, one
 * cut off on the way, a server fault — may have gone through all the same.
 */
export function isRefused(err: unknown): err is ApiError {
  return isApiError(err) && err.kind === "http" && err.status >= 400 && err.status < 500;
}

/** What the server answers for a part of HueVistaa its team hasn't switched on for this shop. */
const SWITCHED_OFF = new Set(["TEAMVISTAA_OFF", "STAFF_OFF", "PRICE_LIST_OFF"]);

/** True when a page is closed by a switch, not by a fault: trying again changes nothing. */
export function isSwitchedOff(err: unknown): boolean {
  return isApiError(err) && err.code !== undefined && SWITCHED_OFF.has(err.code);
}

/**
 * The sentence to show a person for a failed call.
 *
 * The backend writes its 4xx messages for people ("Please upload a photo of an indoor
 * room…"), and the website shows them as they are — so do we, in Hindi where we know them
 * (i18n/server-hi.ts). A 5xx message may be technical, so it is never shown. A raw status
 * code is never shown.
 */
export function messageFor(err: unknown, fallback: string = t("errors.generic")): string {
  if (!isApiError(err)) return fallback;
  if (err.kind === "network") return t("errors.network");
  if (err.kind === "timeout") return t("errors.timeout");
  if (err.status === 401) return t("errors.sessionEnded");
  // The backend's 429s say how long to wait ("Try again in about 12 minutes").
  if (err.status === 429) return fromServer(err.message) || t("errors.tooMany");
  if (err.status >= 500) return t("errors.server");
  return fromServer(err.message) || fallback;
}

/**
 * A form's failure, split: the server's message for `fieldName` when it sent one (to show
 * under that field), otherwise the sentence for a banner.
 */
export function fieldErrorOr(err: unknown, fieldName: string): { field: string | null; message: string } {
  const said = isApiError(err) ? err.fieldErrors?.[fieldName] : undefined;
  return { field: said ? fromServer(said) : null, message: messageFor(err) };
}
