import React, { useEffect, useRef, useState } from "react";
import { useMutationRequest } from "../requests/renderer/useAuthenticatedRequests";
import { RequestType } from "../requests/api-types";
import { OnboardingStep, useApp } from "../contexts/AppContext";
import {
  WelcomeStep,
  PermissionsStep,
  ProfileForm,
  KeysStep,
  DemoStep,
  VisionStep,
  OnboardingNav,
} from "./permissions-wizard-steps";
import { buildFullName, parseFullName } from "../utils/onboarding";

const PermissionsWizard: React.FC = () => {
  const {
    markOnboardingComplete: closeOnboarding,
    isWindows,
    onboardingStep: step,
    setOnboardingStep: setStep,
  } = useApp();

  const [profile, setProfile] = useState<ProfileForm>({ firstName: "", lastName: "", work: "" });
  const [saving, setSaving] = useState(false);

  const [accessGranted, setAccessGranted] = useState<boolean>(false);
  const [screenGranted, setScreenGranted] = useState<boolean>(false);
  const [microphoneGranted, setMicrophoneGranted] = useState<boolean>(false);
  const [checkingPerms, setCheckingPerms] = useState<boolean>(false);
  const [requestingAccess, setRequestingAccess] = useState<boolean>(false);
  const [requestingScreen, setRequestingScreen] = useState<boolean>(false);
  const [requestingMicrophone, setRequestingMicrophone] = useState<boolean>(false);
  const [micRequestAttempted, setMicRequestAttempted] = useState<boolean>(false);

  const saveOnboardingMutation = useMutationRequest({
    requestType: RequestType.SaveOnboardingProfile,
  });

  const latestProfileRef = useRef<ProfileForm>(profile);
  useEffect(() => {
    latestProfileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    return () => {
      const latest = latestProfileRef.current;
      window.electronAPI.saveOnboardingProfile({
        fullName: buildFullName(latest.firstName, latest.lastName),
        work: latest.work,
      });
      saveOnboardingMutation.mutate({
        firstName: latest.firstName,
        lastName: latest.lastName,
        work: latest.work,
      });
    };
  }, []);

  useEffect(() => {
    const load = async () => {
      const saved = await window.electronAPI.getOnboardingProfile();
      if (saved?.success && saved.profile) {
        const { firstName, lastName } = parseFullName(saved.profile.fullName);
        setProfile({
          firstName,
          lastName,
          work: saved.profile.work || "",
        });
      }
    };
    load();
  }, []);

  const didInitStepRef = useRef(false);
  useEffect(() => {
    if (didInitStepRef.current) return;
    if (step === OnboardingStep.Welcome) {
      setStep(isWindows ? OnboardingStep.Keys : OnboardingStep.Permissions);
    }
    didInitStepRef.current = true;
  }, [isWindows]);

  const refreshPermissions = async (): Promise<{
    access: boolean;
    screen: boolean;
    mic: boolean;
  }> => {
    setCheckingPerms(true);
    const a = await window.electronAPI.checkAccessibilityPermissions();
    const s = await window.electronAPI.checkScreenRecordingPermissions();
    let m = false;
    if (navigator?.permissions?.query) {
      const status = await navigator.permissions.query({ name: "microphone" as PermissionName });
      m = status?.state === "granted";
    } else if (navigator?.mediaDevices?.enumerateDevices) {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const hasLabeledInput = devices.some(
        (d) => d.kind === "audioinput" && !!(d.label && d.label.trim().length > 0)
      );
      m = micRequestAttempted && hasLabeledInput;
    }
    setAccessGranted(!!a);
    setScreenGranted(!!s);
    setMicrophoneGranted(!!m);
    setCheckingPerms(false);
    return { access: !!a, screen: !!s, mic: !!m };
  };

  const requestAccessibility = async () => {
    setRequestingAccess(true);
    const ok = await window.electronAPI.requestAccessibilityPermissions();
    setAccessGranted(!!ok);
    setRequestingAccess(false);
  };

  const openScreenRecordingSettings = async () => {
    await window.electronAPI.openExternal(
      "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture"
    );
  };

  const requestScreenRecording = async () => {
    setRequestingScreen(true);
    const supportsGetDisplayMedia =
      typeof navigator !== "undefined" &&
      !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
    const run = async () => {
      if (supportsGetDisplayMedia) {
        return navigator.mediaDevices
          .getDisplayMedia({ video: true, audio: false })
          .then((stream) => {
            stream.getTracks().forEach((t) => t.stop());
          });
      } else {
        await openScreenRecordingSettings();
      }
    };
    await run();
    await refreshPermissions();
    setRequestingScreen(false);
  };

  const requestMicrophone = async () => {
    setRequestingMicrophone(true);
    setMicRequestAttempted(true);
    const run = async () => {
      if (navigator?.mediaDevices?.getUserMedia) {
        return navigator.mediaDevices.getUserMedia({ audio: true, video: false }).then((stream) => {
          stream.getTracks().forEach((t) => t.stop());
        });
      }
    };
    await run();
    await refreshPermissions();
    setRequestingMicrophone(false);
  };

  const handleSaveProfileAndFinish = async () => {
    setSaving(true);
    await window.electronAPI.saveOnboardingProfile({
      fullName: buildFullName(profile.firstName, profile.lastName),
      work: profile.work,
    });
    await saveOnboardingMutation.mutateAsync({
      firstName: profile.firstName,
      lastName: profile.lastName,
      work: profile.work,
    });
    setSaving(false);
    await closeOnboarding();
  };

  useEffect(() => {
    return () => {
      window.electronAPI.closePermissionsWindow();
    };
  }, []);

  let content: React.ReactNode = null;
  if (!isWindows && step === OnboardingStep.Permissions) {
    content = (
      <PermissionsStep
        isWindows={isWindows}
        accessGranted={accessGranted}
        screenGranted={screenGranted}
        microphoneGranted={microphoneGranted}
        checkingPerms={checkingPerms}
        requestingAccess={requestingAccess}
        requestingScreen={requestingScreen}
        requestingMicrophone={requestingMicrophone}
        onRequestAccessibility={requestAccessibility}
        onRefreshPermissions={refreshPermissions}
        onOpenScreenRecordingSettings={openScreenRecordingSettings}
        onRequestScreenRecording={requestScreenRecording}
        onRequestMicrophone={requestMicrophone}
      />
    );
  } else if (step === OnboardingStep.Keys) {
    content = <KeysStep isWindows={isWindows} />;
  } else if (step === OnboardingStep.Demo) {
    content = <DemoStep isWindows={isWindows} />;
  } else if (step === OnboardingStep.Demo2) {
    content = <VisionStep isWindows={isWindows} />;
  } else if (step === OnboardingStep.Welcome) {
    content = <WelcomeStep profile={profile} setProfile={setProfile} />;
  }

  let onBack: (() => void) | undefined;
  let onNext: () => void | Promise<void> = () => {};
  let nextLabel = "Continue";

  if (isWindows) {
    if (step === OnboardingStep.Keys) {
      onBack = undefined;
      onNext = () => setStep(OnboardingStep.Demo);
    } else if (step === OnboardingStep.Demo) {
      onBack = () => setStep(OnboardingStep.Keys);
      onNext = () => setStep(OnboardingStep.Demo2);
    } else if (step === OnboardingStep.Demo2) {
      onBack = () => setStep(OnboardingStep.Demo);
      onNext = () => setStep(OnboardingStep.Welcome);
    } else if (step === OnboardingStep.Welcome) {
      onBack = () => setStep(OnboardingStep.Demo);
      onNext = handleSaveProfileAndFinish;
      nextLabel = "Continue to app";
    }
  } else {
    if (step === OnboardingStep.Permissions) {
      onBack = undefined;
      onNext = async () => {
        await window.electronAPI.permissionsStepComplete();
        setStep(OnboardingStep.Keys);
      };
    } else if (step === OnboardingStep.Keys) {
      onBack = () => setStep(OnboardingStep.Permissions);
      onNext = () => setStep(OnboardingStep.Demo);
    } else if (step === OnboardingStep.Demo) {
      onBack = () => setStep(OnboardingStep.Keys);
      onNext = () => setStep(OnboardingStep.Demo2);
    } else if (step === OnboardingStep.Demo2) {
      onBack = () => setStep(OnboardingStep.Demo);
      onNext = () => setStep(OnboardingStep.Welcome);
    } else if (step === OnboardingStep.Welcome) {
      onBack = () => setStep(OnboardingStep.Demo);
      onNext = handleSaveProfileAndFinish;
      nextLabel = "Continue to app";
    }
  }

  return (
    <div data-overlay-interactive>
      <div className="relative w-full max-w-2xl mx-4 rounded-2xl border border-zinc-700/60 bg-zinc-900/95 backdrop-blur-md shadow-xl overflow-hidden flex flex-col h-[720px]">
        <div className="drag-region h-9 rounded-t-2xl bg-gradient-to-r from-zinc-800/70 via-zinc-800/40 to-zinc-800/70 border-b border-zinc-700/60 backdrop-blur-sm transition-colors" />
        <div className="flex-1 overflow-hidden flex flex-col">
          <div className="flex-1 overflow-y-auto p-6">{content}</div>
          <OnboardingNav
            onBack={onBack}
            onNext={onNext}
            nextLabel={nextLabel}
            nextLoading={saving}
          />
        </div>
      </div>
    </div>
  );
};

export default PermissionsWizard;
