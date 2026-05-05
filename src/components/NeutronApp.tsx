import React from "react";
import { AuthProvider } from "../contexts/AuthContext";
import { QueryClientProvider } from "@tanstack/react-query";
import { QueryClient } from "@tanstack/react-query";
import { UserTierProvider } from "../contexts/UserTierContext";
import { AppProvider } from "../contexts/AppContext";
import { RunningAppProvider } from "../contexts/RunningAppContext";
import { AgentProvider } from "../contexts/AgentContext";
import { VoiceRecordingProvider } from "../contexts/VoiceRecordingContext";
import { KeyboardProvider } from "../contexts/KeyboardContext";
import { ScreenProvider } from "../contexts/ScreenContext";
import { ScreenRecordingProvider } from "../contexts/ScreenRecordingContext";
import { ScreenshotProvider } from "../contexts/ScreenshotContext";
import { PreemptiveHelpProvider } from "../contexts/PreemptiveHelpContext";
import { NotificationProvider } from "../contexts/NotificationContext";
import AppContent from "./AppContent";
import { SolveSelectionProvider } from "../contexts/SolveSelectionContext";

const queryClient = new QueryClient();

const NeutronApp: React.FC = () => {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        <UserTierProvider>
          <AppProvider>
            <RunningAppProvider>
              <AgentProvider>
                <VoiceRecordingProvider>
                  <KeyboardProvider>
                    <ScreenProvider>
                      <ScreenRecordingProvider>
                        <ScreenshotProvider>
                          <PreemptiveHelpProvider>
                            <NotificationProvider>
                              <SolveSelectionProvider>
                                <AppContent />
                              </SolveSelectionProvider>
                            </NotificationProvider>
                          </PreemptiveHelpProvider>
                        </ScreenshotProvider>
                      </ScreenRecordingProvider>
                    </ScreenProvider>
                  </KeyboardProvider>
                </VoiceRecordingProvider>
              </AgentProvider>
            </RunningAppProvider>
          </AppProvider>
        </UserTierProvider>
      </QueryClientProvider>
    </AuthProvider>
  );
};

export default NeutronApp;
