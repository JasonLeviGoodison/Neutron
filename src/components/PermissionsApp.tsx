import React, { useEffect } from "react";
import { AuthProvider } from "../contexts/AuthContext";
import { QueryClientProvider } from "@tanstack/react-query";
import { QueryClient } from "@tanstack/react-query";
import { UserTierProvider } from "../contexts/UserTierContext";
import { AppProvider } from "../contexts/AppContext";
import PermissionsContent from "./PermissionsContent";
import { PermissionsScreenProvider } from "../contexts/PermissionsScreenContext";
const queryClient = new QueryClient();

const PermissionsApp: React.FC = () => {
  useEffect(() => {
    window.electronAPI?.disableClickThrough?.();
  }, []);

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        <UserTierProvider>
          <AppProvider>
            <PermissionsScreenProvider>
              <PermissionsContent />
            </PermissionsScreenProvider>
          </AppProvider>
        </UserTierProvider>
      </QueryClientProvider>
    </AuthProvider>
  );
};

export default PermissionsApp;
