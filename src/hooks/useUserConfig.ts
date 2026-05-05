import { useQueryRequest, useMutationRequest } from "../requests/renderer/useAuthenticatedRequests";
import { UseQueryResult, UseMutationResult } from "@tanstack/react-query";
import { RequestType } from "../requests/api-types";
import {
  UserConfigGetResponse,
  UserConfigUpdateRequest,
  UserConfigUpdateResponse,
} from "../requests/types";

export const useUserConfig = (): UseQueryResult<UserConfigGetResponse, Error> => {
  return useQueryRequest({
    requestType: RequestType.GetUserConfig,
    queryKeyFn: () => ["userConfig"],
    data: {},
    options: {
      staleTime: 1000 * 60 * 5, // 5 minutes
    },
  });
};

export const useUpdateUserConfig = (): UseMutationResult<
  UserConfigUpdateResponse,
  Error,
  UserConfigUpdateRequest
> => {
  return useMutationRequest({
    requestType: RequestType.UpdateUserConfig,
  });
};

export default useUserConfig;
