import { AxiosRequestConfig } from "axios";
import { urlMap } from "../requestRegistry";
import { useQuery, UseMutationResult, useMutation, UseQueryResult } from "@tanstack/react-query";
import { AuthContext } from "../../contexts/AuthContext";
import { useContext } from "react";
import { axiosInstance } from "./http-client";
import { RequestMap, RequestType } from "../api-types";

export type QueryKeyFn<T> = (data: T) => string[];

let cachedDesktopVersion: string | undefined;
let desktopVersionPromise: Promise<string | undefined> | null = null;

function getDesktopVersion(): Promise<string | undefined> {
  if (cachedDesktopVersion) return Promise.resolve(cachedDesktopVersion);
  if (desktopVersionPromise) return desktopVersionPromise;
  desktopVersionPromise = window.electronAPI
    .getPlatformInfo()
    .then((info: { success?: boolean; version?: string }): string | undefined => {
      const v = info?.success ? info.version : undefined;
      if (v) {
        cachedDesktopVersion = v;
      }
      return v;
    })
    .catch((_: unknown): string | undefined => undefined)
    .finally(() => {
      desktopVersionPromise = null;
    });
  return desktopVersionPromise;
}

function useRequest(requireAuth: boolean = true) {
  const { getToken } = useContext(AuthContext);

  const makeRequest = async <T extends RequestType>(
    requestType: T,
    data?: RequestMap[T]["request"],
    config: AxiosRequestConfig = {}
  ): Promise<RequestMap[T]["response"]> => {
    const url = urlMap[requestType];
    let headers = { ...config.headers };

    if (requireAuth) {
      const token = await getToken();
      headers = { ...headers, Authorization: `Bearer ${token}` };
    }

    const desktopVersion = await getDesktopVersion();
    if (desktopVersion) {
      headers = { ...headers, "X-Desktop-Version": desktopVersion };
    }

    const execute = async () => {
      const isFormData = typeof FormData !== "undefined" && data instanceof FormData;
      const finalHeaders = isFormData
        ? headers // do not override Content-Type
        : { "Content-Type": "application/json", ...headers };

      return axiosInstance<RequestMap[T]["response"]>(url, {
        ...config,
        headers: finalHeaders,
        method: "POST",
        data,
      });
    };

    try {
      const response = await execute();
      return response.data;
    } catch (error: any) {
      const status = error?.response?.status;
      const statusText = error?.response?.statusText;

      if (status === 401 && requireAuth) {
        try {
          const refreshed = await window.electronAPI.refreshTokens();
          if (refreshed?.success) {
            const newToken = refreshed.token || (await getToken());
            const retryHeaders = { ...headers, Authorization: `Bearer ${newToken}` };
            const retryResponse = await axiosInstance<RequestMap[T]["response"]>(url, {
              ...config,
              headers: retryHeaders,
              method: "POST",
              data,
            });
            return retryResponse.data;
          }
        } catch {}
      }

      if (status === 429) {
        const rateLimitError = new Error(
          `Rate limit exceeded (429): ${statusText || "Too many requests"}`
        );
        throw rateLimitError;
      }

      const errorMessage = `HTTP ${status}: ${statusText || error?.message || "Request failed"}`;
      throw new Error(errorMessage);
    }
  };

  return makeRequest;
}

export function useQueryRequest<T extends RequestType>({
  requestType,
  data,
  config,
  queryKeyFn,
  options,
  requireAuth = true,
}: {
  requestType: T;
  queryKeyFn: QueryKeyFn<RequestMap[T]["request"]>;
  data: RequestMap[T]["request"];
  config?: AxiosRequestConfig;
  options?: {
    staleTime?: number;
    refetchOnWindowFocus?: boolean;
    refetchInterval?: number;
    enabled?: boolean;
  };
  requireAuth?: boolean;
}): UseQueryResult<RequestMap[T]["response"], Error> {
  const makeRequest = useRequest(requireAuth);
  const queryKey = queryKeyFn(data);
  return useQuery<RequestMap[T]["response"], Error>({
    queryKey,
    queryFn: async () => {
      const response = await makeRequest(requestType, data, config);
      return response;
    },
    staleTime: options?.staleTime ?? 60 * 1000,
    refetchOnWindowFocus: options?.refetchOnWindowFocus ?? true,
    refetchInterval: options?.refetchInterval ?? 60 * 1000,
    enabled: options?.enabled ?? true,
  });
}

export function useMutationRequest<T extends RequestType>({
  requestType,
  config,
  requireAuth = true,
}: {
  requestType: T;
  config?: AxiosRequestConfig;
  requireAuth?: boolean;
}): UseMutationResult<RequestMap[T]["response"], Error, RequestMap[T]["request"]> {
  const makeRequest = useRequest(requireAuth);

  return useMutation<RequestMap[T]["response"], Error, RequestMap[T]["request"]>({
    mutationFn: (data) => makeRequest(requestType, data, config),
  });
}

export function useStreamingRequest(requireAuth: boolean = true) {
  const { getToken } = useContext(AuthContext);

  const makeStreamingRequest = async <T extends RequestType>(
    requestType: T,
    data?: RequestMap[T]["request"]
  ): Promise<ReadableStream<Uint8Array>> => {
    const path = urlMap[requestType];
    const url = path;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    const desktopVersion = await getDesktopVersion();
    if (desktopVersion) {
      headers["X-Desktop-Version"] = desktopVersion;
    }

    if (requireAuth) {
      const token = await getToken();
      headers.Authorization = `Bearer ${token}`;
    }

    const doFetch = async (h: Record<string, string>) =>
      fetch(url, {
        method: "POST",
        headers: h,
        body: JSON.stringify(data),
      });

    let response = await doFetch(headers);
    if (response.status === 401 && requireAuth) {
      try {
        const refreshed = await window.electronAPI.refreshTokens();
        if (refreshed?.success) {
          const newToken = refreshed.token || (await getToken());
          const retryHeaders = { ...headers, Authorization: `Bearer ${newToken}` };
          response = await doFetch(retryHeaders);
        }
      } catch {}
    }

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(`Rate limit exceeded (429): ${response.statusText || "Too many requests"}`);
      }
      throw new Error(`Failed to fetch stream. Status: ${response.status} ${response.statusText}`);
    }

    if (!response.body) {
      throw new Error("ReadableStream not found in the response");
    }

    return response.body;
  };

  return makeStreamingRequest;
}

export { useRequest };
