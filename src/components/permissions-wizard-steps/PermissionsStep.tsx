import React from "react";
import Button from "../Button";
import { StepHeader, Card, Tag } from "./shared";
import { Shield, Monitor, Mic } from "lucide-react";
import { OnboardingStep, OnboardingTotalSteps } from "../../contexts/AppContext";

interface PermissionsStepProps {
  isWindows: boolean;
  accessGranted: boolean;
  screenGranted: boolean;
  microphoneGranted?: boolean;
  checkingPerms: boolean;
  requestingAccess: boolean;
  requestingScreen?: boolean;
  requestingMicrophone?: boolean;
  onRequestAccessibility: () => Promise<void>;
  onRefreshPermissions: () => Promise<{
    access: boolean;
    screen: boolean;
    mic: boolean;
  }>;
  onOpenScreenRecordingSettings: () => Promise<void>;
  onRequestScreenRecording?: () => Promise<void>;
  onRequestMicrophone?: () => Promise<void>;
}

const PermissionsStep: React.FC<PermissionsStepProps> = ({
  isWindows,
  accessGranted,
  screenGranted,
  microphoneGranted,
  checkingPerms,
  requestingAccess,
  requestingScreen,
  requestingMicrophone,
  onRequestAccessibility,
  onRefreshPermissions,
  onOpenScreenRecordingSettings,
  onRequestScreenRecording,
  onRequestMicrophone,
}) => {
  return (
    <div className="history-container">
      <StepHeader
        step={OnboardingStep.Permissions}
        total={OnboardingTotalSteps}
        title="Permissions"
        subtitle={
          isWindows
            ? "On Windows, please run the app as Administrator for full control."
            : "We need these to automate your screen."
        }
      />

      {!isWindows && (
        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-sky-500/15 text-sky-300">
                  <Shield className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-zinc-200">Accessibility</div>
                  <div className="text-xs text-zinc-400">Allow control for automation</div>
                </div>
              </div>
              <Tag ok={accessGranted}>{accessGranted ? "Granted" : "Required"}</Tag>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={onRequestAccessibility}
                loading={requestingAccess}
              >
                Grant
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={onRefreshPermissions}
                disabled={checkingPerms}
              >
                {checkingPerms ? "Rechecking..." : "Recheck"}
              </Button>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-indigo-500/15 text-indigo-300">
                  <Monitor className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-zinc-200">Screen recording</div>
                  <div className="text-xs text-zinc-400">Enable screen capture permission</div>
                </div>
              </div>
              <Tag ok={screenGranted}>{screenGranted ? "Granted" : "Required"}</Tag>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={onRequestScreenRecording || onOpenScreenRecordingSettings}
                loading={!!requestingScreen}
              >
                Grant
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={onRefreshPermissions}
                disabled={checkingPerms}
              >
                {checkingPerms ? "Rechecking..." : "Recheck"}
              </Button>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-rose-500/15 text-rose-300">
                  <Mic className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-zinc-200">Microphone</div>
                  <div className="text-xs text-zinc-400">Enable audio input permission</div>
                </div>
              </div>
              <Tag ok={!!microphoneGranted}>{microphoneGranted ? "Granted" : "Required"}</Tag>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={onRequestMicrophone}
                loading={!!requestingMicrophone}
              >
                Grant
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={onRefreshPermissions}
                disabled={checkingPerms}
              >
                {checkingPerms ? "Rechecking..." : "Recheck"}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Windows admin check temporarily commented out */}
      {/*
      {isWindows && (
        <Card>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-300">
                <Shield className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-zinc-200">Administrator status</div>
                <div className="text-xs text-zinc-400">
                  Relaunch as Administrator for full control
                </div>
              </div>
            </div>
            <Tag ok={checkingAdmin ? undefined : isAdmin}>
              {checkingAdmin ? "Checking..." : isAdmin ? "Running as Admin" : "Not Admin"}
            </Tag>
          </div>
          <div className="mt-3">
            <Button
              variant="outline"
              size="sm"
              onClick={onRefreshWindowsAdmin}
              disabled={checkingAdmin}
            >
              Recheck
            </Button>
          </div>
        </Card>
      )}
      */}
    </div>
  );
};

export default PermissionsStep;
