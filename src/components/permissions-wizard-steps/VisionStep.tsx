import React from "react";
import { StepHeader, Card } from "./shared";
import { OnboardingStep, OnboardingTotalSteps } from "../../contexts/AppContext";
import KeyboardShortcut from "../KeyboardShortcut";

interface VisionStepProps {
  isWindows: boolean;
}

const VisionStep: React.FC<VisionStepProps> = ({ isWindows }) => {
  const headerStep = OnboardingStep.Demo2;
  const headerTotal = OnboardingTotalSteps;
  const keyLabel = isWindows ? "Left Alt" : "Right Option";

  return (
    <div className="history-container flex flex-col min-h-0">
      <StepHeader
        step={headerStep}
        total={headerTotal}
        title="Visual understanding"
        subtitle={`Hold ${keyLabel} and ask: Tell me what you see.`}
      />

      <div className="space-y-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md px-4 py-3 text-sm text-zinc-200 shadow-[0_8px_24px_rgba(0,0,0,0.25)]">
          Hold <KeyboardShortcut keys={[keyLabel]} isWindows={isWindows} /> and ask:{" "}
          <span className="text-white">"Tell me what you see"</span>
        </div>

        <Card>
          <div className="flex items-center justify-center p-2">
            <img
              src="assets/icons/icon-512x512.png"
              alt="Sample for visual description"
              className="max-h-64 rounded-xl border border-white/10 shadow-[0_10px_30px_rgba(0,0,0,0.35)]"
            />
          </div>
        </Card>
      </div>
    </div>
  );
};

export default VisionStep;
