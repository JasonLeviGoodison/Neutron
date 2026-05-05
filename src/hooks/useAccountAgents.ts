import { useQueryRequest } from "../requests/renderer/useAuthenticatedRequests";
import { UseQueryResult } from "@tanstack/react-query";
import { RequestType } from "../requests/api-types";
import { GetAccountAgentsResponse } from "../requests/types";

const useAccountAgents = (): UseQueryResult<GetAccountAgentsResponse, Error> => {
  return useQueryRequest({
    requestType: RequestType.GetAccountAgents,
    queryKeyFn: () => ["accountAgents"],
    data: {}, // Empty since we're getting agents for the authenticated user
    options: {
      staleTime: 1000 * 30, // 30 seconds
    },
  });
};

export default useAccountAgents;
