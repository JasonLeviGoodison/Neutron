import React from "react";
import Button from "../Button";

interface OnboardingNavProps {
  onBack?: () => void;
  onNext: () => void | Promise<void>;
  backLabel?: string;
  nextLabel?: string;
  nextLoading?: boolean;
}

const OnboardingNav: React.FC<OnboardingNavProps> = ({
  onBack,
  onNext,
  backLabel = "Back",
  nextLabel = "Continue",
  nextLoading,
}) => {
  return (
    <div className="shrink-0 bg-zinc-900/95 backdrop-blur-sm border-t border-zinc-700/40 py-2 px-2 flex items-center justify-between">
      <div>
        {onBack ? (
          <Button variant="outline" size="sm" onClick={onBack}>
            {backLabel}
          </Button>
        ) : (
          <div className="w-[76px]" />
        )}
      </div>
      <Button variant="secondary" size="sm" onClick={onNext} loading={!!nextLoading}>
        {nextLabel}
      </Button>
    </div>
  );
};

export default OnboardingNav;
