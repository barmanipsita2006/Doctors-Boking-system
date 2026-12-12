import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { ApiError, type ApiErrorCode } from "./errors";
import { enterMaintenance } from "./maintenance";

/** Success envelope shared by every endpoint (docs/API.md §Conventions). */
export interface Envelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ErrorEnvelope {
  success: false;
  message: string;
  error: { code: string; details?: unknown };
}

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export const api: AxiosInstance = axios.create({
  baseURL: "/api/v1",
  withCredentials: true, // HTTP-only cookies: mediai_at / mediai_rt
  headers: { Accept: "application/json" },
  timeout: 30_000,
});

// ── Single-flight refresh-on-401 ───────────────────────────────────────────
let refreshInFlight: Promise<boolean> | null = null;

function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = axios
      .post<Envelope<unknown>>("/api/v1/auth/refresh", null, { withCredentials: true })
      .then(() => true)
      .catch(() => false)
      .finally(() => {
        // Release the slot on the next tick so concurrent callers can reuse it.
        setTimeout(() => {
          refreshInFlight = null;
        }, 0);
      });
  }
  return refreshInFlight;
}

function isRefreshCall(config: AxiosRequestConfig | undefined): boolean {
  return (config?.url ?? "").includes("/auth/refresh");
}

api.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError<ErrorEnvelope>) => {
    const original = error.config as RetriableConfig | undefined;
    const status = error.response?.status;
    const code = error.response?.data?.error?.code;

    if (code === "MAINTENANCE") enterMaintenance();

    const canRetry =
      status === 401 &&
      original !== undefined &&
      original._retry !== true &&
      !isRefreshCall(original) &&
      error.response?.config?.url !== "/auth/login";

    if (canRetry) {
      original._retry = true;
      const refreshed = await refreshSession();
      if (refreshed) return api.request(original);
    }

    throw toApiError(error);
  }
);

/** Normalizes every failure mode into an `ApiError`. */
export function toApiError(error: AxiosError<ErrorEnvelope>): ApiError {
  if (error.response) {
    const body = error.response.data;
    const code = (body?.error?.code ?? "CLIENT_ERROR") as ApiErrorCode;
    return new ApiError({
      code,
      message: body?.message ?? error.message,
      status: error.response.status,
      details: body?.error?.details,
    });
  }
  if (error.code === "ECONNABORTED" || error.code === "ERR_NETWORK") {
    return new ApiError({ code: "NETWORK_ERROR", message: error.message, status: 0 });
  }
  return new ApiError({ code: "CLIENT_ERROR", message: error.message, status: 0 });
}

// ── Envelope-unwrapping helpers ────────────────────────────────────────────

async function unwrap<T>(promise: Promise<AxiosResponse<Envelope<T>>>): Promise<T> {
  const { data } = await promise;
  return data.data;
}

export const http = {
  get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return unwrap<T>(api.get<Envelope<T>>(url, config));
  },
  post<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
    return unwrap<T>(api.post<Envelope<T>>(url, body, config));
  },
  patch<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
    return unwrap<T>(api.patch<Envelope<T>>(url, body, config));
  },
  put<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
    return unwrap<T>(api.put<Envelope<T>>(url, body, config));
  },
  delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return unwrap<T>(api.delete<Envelope<T>>(url, config));
  },
};

/** Multipart upload helper — the API expects a `file` field (+ optional meta). */
export async function uploadForm<T>(url: string, form: FormData): Promise<T> {
  const { data } = await api.post<Envelope<T>>(url, form, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 120_000,
  });
  return data.data;
}
