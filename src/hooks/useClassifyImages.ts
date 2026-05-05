import { useMutationRequest } from "../requests/renderer/useAuthenticatedRequests";
import { RequestType } from "../requests/api-types";
import { ClassifyImagesRequest, ClassifyImagesResponse } from "../requests/types";

export default function useClassifyImages() {
  const mutation = useMutationRequest({ requestType: RequestType.ClassifyImages });

  return {
    ...mutation,
    mutate: (
      payload: ClassifyImagesRequest,
      options?: {
        onSuccess?: (response: ClassifyImagesResponse) => void;
        onError?: (error: Error) => void;
      }
    ) => mutation.mutate(payload, options as any),
  };
}
