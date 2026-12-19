import { env } from "@/config/env";
import { getAppCheckHeaders } from "@/config/firebase";

type Params = Record<string, string | number | boolean | null | undefined>;
type TokenProvider = () => Promise<string | null>;

let tokenProvider: TokenProvider = async () => null;
export const setTokenProvider = (provider: TokenProvider) => {
  tokenProvider = provider;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export class DemoModeError extends Error {
  constructor() {
    super("demo");
    this.name = "DemoModeError";
  }
}

interface RequestOptions {
  params?: Params;
  body?: unknown;
  responseType?: "json" | "blob";
}

async function readError(res: Response): Promise<ApiError> {
  let message = `HTTP ${res.status}`;
  let errors: Record<string, string[]> | undefined;
  try {
    const type = res.headers.get("content-type") ?? "";
    if (type.includes("json")) {
      const problem = await res.json();
      errors = problem?.errors && typeof problem.errors === "object" ? problem.errors : undefined;
      message = (errors ? Object.values(errors).flat().join("\n") : "") || problem?.detail || problem?.title || message;
    } else {
      const text = await res.text();
      if (text && text.length < 500) message = text;
    }
  } catch {
    /* keep the generic message */
  }
  return new ApiError(message, res.status, errors);
}

export async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const url = new URL(`${env.publicUrl}/api/${path}`, window.location.origin);
  Object.entries(options.params ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  });

  const headers: Record<string, string> = { ...(await getAppCheckHeaders()) };
  const token = await tokenProvider();
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (options.body instanceof FormData) body = options.body;
  else if (options.body !== undefined) {
    body = JSON.stringify(options.body);
    headers["Content-Type"] = "application/json";
  }

  let res: Response;
  try {
    res = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(30_000) });
  } catch (e) {
    throw new ApiError(e instanceof Error && e.name === "TimeoutError" ? "timeout" : "network", 0);
  }
  if (!res.ok) throw await readError(res);
  if (options.responseType === "blob") return (await res.blob()) as T;

  const text = await res.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    // Non-JSON body (e.g. the SPA's index.html when /api isn't routed to the backend).
    throw new ApiError("network", 0);
  }
}

export const http = {
  get: <T>(path: string, params?: Params) => request<T>("GET", path, { params }),
  post: <T = void>(path: string, body?: unknown, params?: Params) => request<T>("POST", path, { body, params }),
  put: <T = void>(path: string, body?: unknown) => request<T>("PUT", path, { body }),
  delete: <T = void>(path: string, params?: Params) => request<T>("DELETE", path, { params }),
  blob: (path: string, params?: Params) => request<Blob>("GET", path, { params, responseType: "blob" }),
};
