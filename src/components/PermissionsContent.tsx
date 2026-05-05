import React, { useEffect } from "react";
import PermissionsWizard from "./PermissionsWizard";
import { useMutationRequest } from "../requests/renderer/useAuthenticatedRequests";
import { RequestType } from "../requests/api-types";
import { useApp } from "../contexts/AppContext";

const PermissionsContent: React.FC = () => {
  const { isOnboardingVisible, onboardingStep } = useApp();

  const saveOnboardingMutation = useMutationRequest({
    requestType: RequestType.SaveOnboardingProfile,
  });

  useEffect(() => {
    const syncOnboardingProfile = async () => {
      const saved = await window.electronAPI.getOnboardingProfile();
      const profile = saved?.profile || saved;

      if (profile && (profile.firstName || profile.fullName || profile.work)) {
        const nameParts = (profile.fullName || "").split(" ");
        const firstName = profile.firstName ?? nameParts[0] ?? "";
        const lastName = profile.lastName ?? nameParts.slice(1).join(" ") ?? "";
        const work = profile.work ?? "";
        saveOnboardingMutation.mutate({ firstName, lastName, work });
      }
    };
    syncOnboardingProfile();
  }, [saveOnboardingMutation]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    const start = async () => {
      const hasAccess = await window.electronAPI.checkAccessibilityPermissions();
      if (!hasAccess) return;
      interval = setInterval(async () => {
        await window.electronAPI.getFrontmostAppInfo();
      }, 2000);
    };
    if (isOnboardingVisible && onboardingStep >= 1) {
      start();
    }
    return () => interval && clearInterval(interval);
  }, [isOnboardingVisible, onboardingStep]);

  return <>{isOnboardingVisible && <PermissionsWizard />}</>;
};

export default PermissionsContent;
