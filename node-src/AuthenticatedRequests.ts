import { AxiosRequestConfig } from "axios";
import { RequestType, RequestMap } from "../src/requests/api-types";

const BACKEND_REMOVED_MESSAGE =
  "This open-source build has no backend wired up. Implement the request handler before calling this endpoint.";

export async function makeAuthenticatedRequest<T extends RequestType>(
  _requestType: T,
  _data?: RequestMap[T]["request"],
  _config: AxiosRequestConfig & { signal?: AbortSignal } = {},
  _requireAuth: boolean = true
): Promise<RequestMap[T]["response"]> {
  throw new Error(BACKEND_REMOVED_MESSAGE);
}

export async function makeAuthenticatedStreamingRequest<T extends RequestType>(
  _requestType: T,
  _data?: RequestMap[T]["request"],
  _requireAuth: boolean = true
): Promise<ReadableStream<Uint8Array>> {
  throw new Error(BACKEND_REMOVED_MESSAGE);
}
