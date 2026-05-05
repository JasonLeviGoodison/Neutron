import React, { useState } from "react";
import { StepHeader, Card, ProfileForm } from "./shared";
import { OnboardingStep, OnboardingTotalSteps } from "../../contexts/AppContext";

interface WelcomeStepProps {
  profile: ProfileForm;
  setProfile: React.Dispatch<React.SetStateAction<ProfileForm>>;
}

const WelcomeStep: React.FC<WelcomeStepProps> = ({ profile, setProfile }) => {
  return (
    <div data-overlay-interactive className="history-container">
      <StepHeader
        step={OnboardingStep.Welcome}
        total={OnboardingTotalSteps}
        title="Welcome"
        subtitle="Tell us a bit about you to personalize the experience."
      />

      <div className="space-y-4">
        <Card>
          <label className="block text-sm font-medium text-zinc-300">First name</label>
          <input
            className="mt-2 w-full rounded-md border border-zinc-700 bg-zinc-900/70 px-3 py-2 text-zinc-100 placeholder-zinc-500 outline-none focus:border-zinc-500"
            value={profile.firstName}
            onChange={(e) => setProfile((p) => ({ ...p, firstName: e.target.value }))}
            placeholder="Jane"
          />
        </Card>

        <Card>
          <label className="block text-sm font-medium text-zinc-300">Last name</label>
          <input
            className="mt-2 w-full rounded-md border border-zinc-700 bg-zinc-900/70 px-3 py-2 text-zinc-100 placeholder-zinc-500 outline-none focus:border-zinc-500"
            value={profile.lastName}
            onChange={(e) => setProfile((p) => ({ ...p, lastName: e.target.value }))}
            placeholder="Doe"
          />
        </Card>

        <Card>
          <label className="block text-sm font-medium text-zinc-300">What do you work on?</label>
          <input
            className="mt-2 w-full rounded-md border border-zinc-700 bg-zinc-900/70 px-3 py-2 text-zinc-100 placeholder-zinc-500 outline-none focus:border-zinc-500"
            value={profile.work}
            onChange={(e) => setProfile((p) => ({ ...p, work: e.target.value }))}
            placeholder="e.g., Frontend at Acme, data analysis, support, ..."
          />
        </Card>
      </div>
    </div>
  );
};

export default WelcomeStep;
