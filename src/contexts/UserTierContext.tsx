import React, { createContext, useContext } from "react";
import { UserTierResponse } from "../requests/types";

type UserTierContextValue = {
  tier?: UserTierResponse["tier"];
  usage?: UserTierResponse["usage"];
  isPro: boolean;
  isFreeTier: boolean;
  isFreeTrial: boolean;
  isLoading: boolean;
};

const UserTierContext = createContext<UserTierContextValue>({
  isPro: true,
  isFreeTier: false,
  isFreeTrial: false,
  isLoading: false,
});

export const UserTierProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <UserTierContext.Provider
      value={{
        isPro: true,
        isFreeTier: false,
        isFreeTrial: false,
        isLoading: false,
      }}
    >
      {children}
    </UserTierContext.Provider>
  );
};

export function useUserTier() {
  return useContext(UserTierContext);
}
