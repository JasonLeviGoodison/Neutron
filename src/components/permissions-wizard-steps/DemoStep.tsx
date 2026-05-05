import React, { useEffect, useState } from "react";
import { StepHeader, Card } from "./shared";
import { OnboardingStep, OnboardingTotalSteps } from "../../contexts/AppContext";
import KeyboardShortcut from "../KeyboardShortcut";

interface DemoStepProps {
  isWindows: boolean;
}

const DemoStep: React.FC<DemoStepProps> = ({ isWindows }) => {
  const [text, setText] = useState("");
  const insertKeyLabel = isWindows ? "Left Alt" : "Fn";
  const headerStep = OnboardingStep.Demo;
  const headerTotal = OnboardingTotalSteps;

  return (
    <div className="history-container flex flex-col min-h-0">
      <StepHeader
        step={headerStep}
        total={headerTotal}
        title="Try inserting text"
        subtitle={`Click the box, then hold ${insertKeyLabel} to insert directly.`}
      />

      <div className="space-y-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md px-4 py-3 text-sm text-zinc-200 shadow-[0_8px_24px_rgba(0,0,0,0.25)]">
          Click the box, then hold{" "}
          <KeyboardShortcut keys={[insertKeyLabel]} isWindows={isWindows} /> to insert directly and
          say: <span className="text-white">"Can you write me an email about Dogs vs Cats?"</span>
        </div>
        <Card>
          <label className="block text-xs font-semibold text-zinc-300 tracking-wide">
            Playground
          </label>
          <textarea
            className="mt-2 w-full h-44 resize-none rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-zinc-100 placeholder-zinc-400 outline-none focus:border-white/20 focus:ring-0 backdrop-blur-md"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Click this box, then hold ${insertKeyLabel} and talk.`}
          />
        </Card>
      </div>
    </div>
  );
};

export default DemoStep;
