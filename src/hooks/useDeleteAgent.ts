import { useQueryClient } from "@tanstack/react-query";
import { useMutationRequest } from "../requests/renderer/useAuthenticatedRequests";
import { DeleteAgentRequest, DeleteAgentResponse } from "../requests/types";
import { RequestType } from "../requests/api-types";

export default function useDeleteAgent() {
  const queryClient = useQueryClient();

  const mutation = useMutationRequest({
    requestType: RequestType.DeleteAgent,
  });

  return {
    ...mutation,
    mutate: (agentId: string) => {
      return mutation.mutate({ agentId } as DeleteAgentRequest, {
        onSuccess: (response: DeleteAgentResponse) => {
          queryClient.invalidateQueries({ queryKey: ["accountAgents"] });
        },
        onError: (error: Error) => {
          console.error("Failed to delete agent:", error);
        },
      });
    },
  };
}
