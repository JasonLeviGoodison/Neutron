import React from "react";
import { StepHeader, Card } from "./shared";
import { Option } from "lucide-react";
import { OnboardingStep, OnboardingTotalSteps } from "../../contexts/AppContext";

interface KeysStepProps {
  isWindows: boolean;
}

const KeysStep: React.FC<KeysStepProps> = ({ isWindows }) => {
  const primaryKeyLabel = isWindows ? "Right Ctrl" : "Right Option";
  const insertKeyLabel = isWindows ? "Left Alt" : "Fn";
  const showOptionIcon = !isWindows;

  const headerStep = OnboardingStep.Keys;
  const headerTotal = OnboardingTotalSteps;

  return (
    <div className="history-container flex flex-col min-h-0">
      <StepHeader
        step={headerStep}
        total={headerTotal}
        title="Keyboard Shortcuts"
        subtitle={
          isWindows
            ? "Use Right Ctrl to open/talk to Neutron. Hold Left Alt to insert into text fields."
            : "Use Right Option to open/talk to Neutron. Hold Fn to insert into text fields."
        }
      />

      <div className="grid gap-3 md:grid-cols-2">
        <Card>
          <div className="flex flex-col items-center justify-center gap-3 p-4">
            <div className="flex items-center gap-3">
              <kbd className="px-3 py-2 text-lg font-semibold text-zinc-200 bg-zinc-700/80 border-2 border-zinc-600 rounded-lg">
                {showOptionIcon ? (
                  <span className="relative inline-flex items-center justify-center w-14 h-10">
                    <span
                      aria-label="Option icon"
                      className="absolute top-0 left-0 inline-block w-3 h-3 text-white flex items-center justify-center text-[10px]"
                    >
                      <Option className="w-3 h-3" />
                    </span>
                    <span className="absolute bottom-0 left-0 text-[10px] text-zinc-300">
                      option
                    </span>
                  </span>
                ) : (
                  primaryKeyLabel
                )}
              </kbd>
              <span className="text-xs text-zinc-400">{primaryKeyLabel}</span>
            </div>
            <ul className="mt-1 space-y-1.5 text-zinc-300 text-sm">
              <li>
                <span className="font-semibold text-white">Tap</span> to open Neutron
              </li>
              <li>
                <span className="font-semibold text-white">Hold</span> to talk with AI
              </li>
            </ul>
          </div>
        </Card>

        <Card>
          <div className="flex flex-col items-center justify-center gap-3 p-4">
            <div className="flex items-center gap-3">
              <kbd className="px-3 py-2 text-lg font-semibold text-zinc-200 bg-zinc-700/80 border-2 border-zinc-600 rounded-lg">
                {isWindows ? "Alt" : "fn"}
              </kbd>
              <span className="text-xs text-zinc-400">{insertKeyLabel}</span>
            </div>
            <ul className="mt-1 space-y-1.5 text-zinc-300 text-sm">
              <li>
                <span className="font-semibold text-white">Hold</span> while focused on a text field
                to insert
              </li>
            </ul>
          </div>
        </Card>
      </div>

      <div className="mt-2 text-center text-[10px] text-zinc-400">
        You can change these anytime in Settings → Keyboard Shortcuts
      </div>
    </div>
  );
};

export default KeysStep;
