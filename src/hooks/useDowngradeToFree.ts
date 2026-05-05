import { useMutationRequest } from "../requests/renderer/useAuthenticatedRequests";
import { RequestType } from "../requests/api-types";

const useDowngradeToFree = () => {
  return useMutationRequest({
    requestType: RequestType.PromotionsDowngradeFree,
  });
};

export default useDowngradeToFree;
