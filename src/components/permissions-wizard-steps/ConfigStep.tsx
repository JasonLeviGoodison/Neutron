import React, { useState } from "react";
import Button from "../Button";
import { StepHeader, Card } from "./shared";
import { Eye, Shield } from "lucide-react";

interface ConfigStepProps {
  stepIndex?: number;
  totalSteps?: number;
  onBack: () => void;
  onNext: (config: { analyzeScreenshots: boolean }) => void;
  initialConfig?: {
    analyzeScreenshots: boolean;
  };
}

const ConfigStep: React.FC<ConfigStepProps> = ({
  stepIndex = 1,
  totalSteps = 3,
  onBack,
  onNext,
  initialConfig = { analyzeScreenshots: true },
}) => {
  const [config, setConfig] = useState(initialConfig);

  const handleContinue = () => {
    onNext(config);
  };

  return (
    <div className="history-container">
      <StepHeader
        step={stepIndex}
        total={totalSteps}
        title="Privacy & Features"
        subtitle="Choose which features to enable. All data stays private on your device."
      />

      <div className="space-y-4">
        {/* Going to ask for screenshots if we ever need it */}
        {/* <Card>
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-purple-500/15 text-purple-300 mt-1">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-semibold text-zinc-200">Preemptive Help</div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.analyzeScreenshots}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, analyzeScreenshots: e.target.checked }))
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                </label>
              </div>
              <div className="text-xs text-zinc-400 mb-3">
                Analyze your screen to proactively suggest helpful actions and workflows
              </div>
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <Shield className="h-3 w-3" />
                <span>
                  Your screen is processed on a server, but never trained on. Our goal is to do this
                  locally.
                </span>
              </div>
            </div>
          </div>
        </Card> */}

        <Card>
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-500/15 text-blue-300 mt-1">
              <Eye className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-semibold text-zinc-200">Semantic File Search</div>
                <label className="relative inline-flex items-center cursor-pointer">
                  {/* Removed */}
                </label>
              </div>
              <div className="text-xs text-zinc-400 mb-3">Feature removed</div>
              <div className="flex items-center gap-2 text-xs text-zinc-500"></div>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <Button variant="outline" size="md" onClick={onBack}>
          Back
        </Button>
        <Button variant="secondary" size="md" onClick={handleContinue}>
          Continue
        </Button>
      </div>
    </div>
  );
};

export default ConfigStep;
