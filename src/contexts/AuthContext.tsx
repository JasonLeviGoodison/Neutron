import React, { ReactNode, createContext } from "react";
import { Profile } from "../requests/types";

type AuthContextType = {
  getToken: () => Promise<string>;
  logOut: () => void;
  getProfile: () => Promise<Profile>;
  userId: string | null;

  isUpgradePaywallOpen: boolean;
  upgradePaywallSource?: string | null;
  openUpgradePaywall: (source?: string) => void;
  closeUpgradePaywall: () => void;
};

const LOCAL_PROFILE = {
  sub: "local-user",
  name: "Local User",
  email: "",
  email_verified: true,
} as unknown as Profile;

export const AuthContext = createContext<AuthContextType>({
  getToken: async () => "",
  logOut: () => {},
  getProfile: async () => LOCAL_PROFILE,
  userId: "local-user",
  isUpgradePaywallOpen: false,
  upgradePaywallSource: null,
  openUpgradePaywall: () => {},
  closeUpgradePaywall: () => {},
});

interface MainAppProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<MainAppProviderProps> = ({ children }) => {
  const value: AuthContextType = {
    getToken: async () => "",
    logOut: () => {},
    getProfile: async () => LOCAL_PROFILE,
    userId: "local-user",
    isUpgradePaywallOpen: false,
    upgradePaywallSource: null,
    openUpgradePaywall: () => {},
    closeUpgradePaywall: () => {},
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
