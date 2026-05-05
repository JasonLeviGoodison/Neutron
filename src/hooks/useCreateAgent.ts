import { useQueryClient } from "@tanstack/react-query";
import { useMutationRequest } from "../requests/renderer/useAuthenticatedRequests";
import { CreateAgentRequest } from "../requests/types";
import { CreateAgentResponse } from "../types";
import { RequestType } from "../requests/api-types";

export default function useCreateAgent() {
  const queryClient = useQueryClient();

  const mutation = useMutationRequest({
    requestType: RequestType.CreateAgent,
  });

  return {
    ...mutation,
    mutate: (agentData: CreateAgentRequest) => {
      return mutation.mutate(agentData, {
        onSuccess: (response: CreateAgentResponse) => {
          // Update the account agents cache with the new agent
          queryClient.invalidateQueries({ queryKey: ["accountAgents"] });
        },
        onError: (error: Error) => {
          console.error("Failed to create agent:", error);
        },
      });
    },
  };
}
