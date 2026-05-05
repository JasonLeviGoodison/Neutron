import React, { useContext, useState } from "react";
import {
  Brain,
  LogOut,
  ChevronRight,
  SquarePen,
  Option,
  History,
  ArrowDown,
  Plug,
} from "lucide-react";
import { MousePointerClick } from "lucide-react";
import { Dropdown, DropdownItem, DropdownSeparator } from "./ui/Dropdown";
import { useApp } from "../contexts/AppContext";
import { useUserTier } from "../contexts/UserTierContext";
import { useAgent } from "../contexts/AgentContext";
import KeyboardSettingsModal from "./KeyboardSettingsModal";
import { AuthContext } from "../contexts/AuthContext";
import GlassButton from "./ui/GlassButton";
import { useSolveSelection } from "../contexts/SolveSelectionContext";
import ComposerSettingsModal from "./ComposerSettingsModal";
import { SidebarToggleDisplayMode } from "../../shared/types/settings";

interface FloatingComposerSettingsProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onOpenProviderModal: () => void;
  onOpenIntegrations?: () => void;
  onOpenAutomation: () => void;
  onNewChat: () => void;
  onOpenConversations: () => void;
  hasUpdate?: boolean;
  onInstallUpdate?: () => void;
}

const FloatingComposerSettings: React.FC<FloatingComposerSettingsProps> = ({
  isOpen,
  onToggle,
  onClose,
  onOpenProviderModal,
  onNewChat,
  onOpenConversations,
  onOpenIntegrations,
  hasUpdate,
  onInstallUpdate,
}) => {
  const { isPro, tier, usage } = useUserTier();
  const { computerUseEnabled, setComputerUseEnabled } = useAgent();
  const {
    isRainbowBackgroundEnabled,
    setRainbowBackgroundEnabled,
    isScreenShareHidden,
    setScreenShareHidden,
    sidebarToggleDisplay,
    setSidebarToggleDisplay,
  } = useApp();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isKeyboardSettingsOpen, setIsKeyboardSettingsOpen] = useState(false);
  const { openUpgradePaywall } = useContext(AuthContext);
  const { startSolveSelection } = useSolveSelection();

  const hasUsageData = tier != null && usage != null;
  const creditsRemaining = hasUsageData ? tier.includedMessagesPerMonth - usage.messageCount : null;

  const buttonIconClass = computerUseEnabled ? "text-white" : "text-[#212121]";
  const computerUseItemClasses = computerUseEnabled
    ? "bg-red-50 text-red-600 hover:bg-red-100"
    : "";
  const computerUseStatusClass = computerUseEnabled ? "text-red-600" : "text-zinc-400";

  const handleComputerUseToggle = (next: boolean) => {
    if (!isPro) {
      openUpgradePaywall("computer_use_toggle");
      return;
    }
    setComputerUseEnabled(next);
  };

  const handleRainbowToggle = (next: boolean) => {
    setRainbowBackgroundEnabled(next);
  };

  const handleScreenShareHiddenToggle = (next: boolean) => {
    setScreenShareHidden(next);
  };

  const handleSidebarToggleDisplayChange = (mode: SidebarToggleDisplayMode) => {
    setSidebarToggleDisplay(mode);
  };

  const handleOpenKeyboardSettings = () => {
    setIsSettingsOpen(false);
    setIsKeyboardSettingsOpen(true);
  };

  const handleContactTeam = () => {};

  return (
    <div className="relative inline-flex z-[100] opacity-100 scale-100 transition duration-150">
      <div className="relative inline-flex">
        <GlassButton
          asCircle
          title="Settings"
          onClick={onToggle}
          variant={computerUseEnabled ? "danger" : "default"}
          className={[
            hasUpdate ? "ring-1 ring-emerald-400/40" : "",
            computerUseEnabled ? "ring-2 ring-red-500/70" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className={buttonIconClass}>
            <path
              d="M9 11.25C10.2426 11.25 11.25 10.2426 11.25 9C11.25 7.75736 10.2426 6.75 9 6.75C7.75736 6.75 6.75 7.75736 6.75 9C6.75 10.2426 7.75736 11.25 9 11.25Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M14.3625 11.25C14.2516 11.4831 14.2127 11.7453 14.2508 12.0017C14.289 12.2582 14.4023 12.4972 14.5763 12.6863L14.6213 12.7312C14.7607 12.8705 14.8712 13.0353 14.9462 13.2163C15.0213 13.3972 15.0596 13.5907 15.0596 13.7862C15.0596 13.9818 15.0213 14.1753 14.9462 14.3562C14.8712 14.5372 14.7607 14.702 14.6213 14.8413C14.482 14.9806 14.3172 15.0911 14.1362 15.1662C13.9553 15.2413 13.7618 15.2795 13.5663 15.2795C13.3707 15.2795 13.1772 15.2413 12.9963 15.1662C12.8153 15.0911 12.6505 14.9806 12.5113 14.8413L12.4663 14.7963C12.2772 14.6223 12.0382 14.509 11.7817 14.4708C11.5253 14.4327 11.2631 14.4716 11.03 14.5825C10.8012 14.6887 10.6085 14.8611 10.4763 15.0785C10.3441 15.2959 10.2783 15.5488 10.2875 15.805V15.9375C10.2875 16.3352 10.1295 16.7166 9.84911 16.9971C9.56875 17.2775 9.18731 17.4355 8.78958 17.4355C8.39186 17.4355 8.01042 17.2775 7.73006 16.9971C7.4497 16.7166 7.29167 16.3352 7.29167 15.9375V15.8775C7.27665 15.6147 7.19171 15.3605 7.04552 15.1426C6.89933 14.9247 6.69722 14.7512 6.45833 14.64C6.22523 14.5291 5.96302 14.4902 5.70655 14.5283C5.45009 14.5664 5.21112 14.6797 5.02208 14.8538L4.97708 14.8988C4.83782 15.0381 4.67301 15.1486 4.49206 15.2237C4.31111 15.2988 4.11757 15.337 3.92208 15.337C3.72659 15.337 3.53305 15.2988 3.3521 15.2237C3.17115 15.1486 3.00634 15.0381 2.86708 14.8988C2.72777 14.7595 2.61726 14.5947 2.54217 14.4138C2.46707 14.2328 2.42884 14.0393 2.42884 13.8438C2.42884 13.6483 2.46707 13.4547 2.54217 13.2738C2.61726 13.0928 2.72777 12.928 2.86708 12.7888L2.91208 12.7438C3.08614 12.5547 3.19945 12.3157 3.23758 12.0592C3.27571 11.8028 3.23684 11.5406 3.13 11.3075C3.02384 11.0787 2.85142 10.886 2.634 10.7538C2.41658 10.6216 2.16375 10.5558 1.9075 10.565H1.775C1.37728 10.565 0.995842 10.407 0.715482 10.1266C0.435121 9.84626 0.277084 9.46481 0.277084 9.06709C0.277084 8.66937 0.435121 8.28792 0.715482 8.00756C0.995842 7.7272 1.37728 7.56917 1.775 7.56917H1.835C2.09783 7.55415 2.35202 7.46921 2.56991 7.32302C2.78781 7.17683 2.96131 6.97472 3.0725 6.73584C3.18344 6.50273 3.22232 6.24052 3.18418 5.98405C3.14605 5.72759 3.03274 5.48862 2.85867 5.29959L2.81367 5.25459C2.67435 5.11532 2.56385 4.95051 2.48875 4.76956C2.41366 4.58861 2.37542 4.39507 2.37542 4.19959C2.37542 4.0041 2.41366 3.81056 2.48875 3.62961C2.56385 3.44866 2.67435 3.28385 2.81367 3.14459C2.95293 3.00527 3.11774 2.89477 3.29869 2.81967C3.47964 2.74458 3.67318 2.70634 3.86867 2.70634C4.06415 2.70634 4.25769 2.74458 4.43864 2.81967C4.61959 2.89477 4.7844 3.00527 4.92367 3.14459L4.96867 3.18959C5.1577 3.36365 5.39666 3.47696 5.65313 3.51509C5.9096 3.55323 6.17181 3.51435 6.40492 3.40751H6.45833C6.68711 3.30134 6.87981 3.12893 7.01201 2.9115C7.14421 2.69408 7.21 2.44126 7.20083 2.18501V2.05251C7.20083 1.65478 7.35887 1.27334 7.63923 0.992979C7.91959 0.712619 8.30103 0.554583 8.69875 0.554583C9.09648 0.554583 9.47792 0.712619 9.75828 0.992979C10.0386 1.27334 10.1967 1.65478 10.1967 2.05251V2.11251C10.1858 2.36875 10.2516 2.62158 10.3838 2.839C10.516 3.05642 10.7087 3.22884 10.9375 3.33501C11.1706 3.44585 11.4328 3.48473 11.6893 3.4466C11.9458 3.40846 12.1847 3.29515 12.3738 3.12109L12.4188 3.07609C12.558 2.93677 12.7228 2.82627 12.9038 2.75117C13.0847 2.67608 13.2783 2.63784 13.4738 2.63784C13.6692 2.63784 13.8628 2.67608 14.0437 2.75117C14.2247 2.82627 14.3895 2.93677 14.5288 3.07609C14.6681 3.21535 14.7786 3.38016 14.8537 3.56111C14.9288 3.74206 14.967 3.9356 14.967 4.13109C14.967 4.32657 14.9288 4.52011 14.8537 4.70106C14.7786 4.88201 14.6681 5.04682 14.5288 5.18609L14.4838 5.23109C14.3097 5.42012 14.1964 5.65908 14.1583 5.91555C14.1201 6.17201 14.159 6.43423 14.2658 6.66734V6.72084C14.3720 6.94962 14.5444 7.14232 14.7618 7.27452C14.9792 7.40672 15.2321 7.47253 15.4883 7.46334H15.6208C16.0186 7.46334 16.4 7.62138 16.6804 7.90174C16.9607 8.1821 17.1188 8.56354 17.1188 8.96126C17.1188 9.35898 16.9607 9.74043 16.6804 10.0208C16.4 10.3011 16.0186 10.4592 15.6208 10.4592H15.5608C15.3046 10.45 15.0517 10.5158 14.8343 10.648C14.6169 10.7802 14.4445 10.9729 14.3383 11.2017V11.25Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </GlassButton>
        <Dropdown isOpen={isOpen} onClose={onClose} placement="top">
          <div className="p-1">
            {hasUpdate && (
              <DropdownItem
                className="rounded-[45px] bg-gradient-to-r from-orange-500 to-pink-500 text-white shadow-[0_6px_18px_rgba(255,106,0,0.35)] hover:opacity-95"
                onClick={() => {
                  onInstallUpdate?.();
                  onClose();
                }}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <ArrowDown size={16} />
                  <span>Install new update</span>
                </span>
              </DropdownItem>
            )}
            <DropdownItem
              onClick={() => {
                setIsSettingsOpen(true);
                onClose();
              }}
            >
              <span className="flex items-center gap-3">
                <Option size={18} />
                <span>Settings</span>
              </span>
              <ChevronRight size={16} className="text-zinc-400" />
            </DropdownItem>
            <DropdownSeparator />
            <DropdownItem
              onClick={() => {
                onOpenIntegrations?.();
                onClose();
              }}
            >
              <span className="flex items-center gap-3">
                <Plug size={18} />
                <span>Integrations</span>
              </span>
            </DropdownItem>
            <DropdownItem
              onClick={() => {
                onOpenConversations();
                onClose();
              }}
            >
              <span className="flex items-center gap-3">
                <History size={18} />
                <span>Conversations</span>
              </span>
            </DropdownItem>
            <DropdownItem
              onClick={() => {
                onOpenProviderModal();
                onClose();
              }}
            >
              <span className="flex items-center gap-3">
                <Brain size={18} />
                <span>AI Models</span>
              </span>
            </DropdownItem>
            <DropdownItem
              onClick={() => {
                startSolveSelection();
                onClose();
              }}
            >
              <span className="flex items-center gap-3">
                <SquarePen size={18} />
                <span>Solve</span>
              </span>
            </DropdownItem>
            <DropdownItem
              className={computerUseItemClasses}
              onClick={() => {
                handleComputerUseToggle(!computerUseEnabled);
                onClose();
              }}
            >
              <span className="flex items-center gap-3">
                <MousePointerClick size={18} />
                <span>Computer Use</span>
              </span>
              <span className={`text-xs font-semibold ${computerUseStatusClass}`}>
                {computerUseEnabled ? "On" : "Off"}
              </span>
            </DropdownItem>
            <DropdownSeparator />
            <div className="grid grid-cols-2 gap-1">
              <DropdownItem
                onClick={() => {
                  try {
                    window.electronAPI?.logOut?.();
                  } catch {}
                  onClose();
                }}
              >
                <span className="flex items-center gap-2">
                  <LogOut size={16} />
                  <span>Log out</span>
                </span>
              </DropdownItem>
              <DropdownItem
                onClick={() => {
                  try {
                    window.electronAPI?.quitApp?.();
                  } catch {}
                  onClose();
                }}
              >
                <span className="flex items-center gap-2">
                  <ArrowDown size={16} className="rotate-180" />
                  <span>Quit App</span>
                </span>
              </DropdownItem>
            </div>
          </div>
        </Dropdown>
      </div>
      <ComposerSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        isRainbowBackgroundEnabled={isRainbowBackgroundEnabled}
        onRainbowChange={handleRainbowToggle}
        isScreenShareHidden={isScreenShareHidden}
        onScreenShareHiddenChange={handleScreenShareHiddenToggle}
        computerUseEnabled={computerUseEnabled}
        onComputerUseToggle={handleComputerUseToggle}
        creditsRemaining={creditsRemaining}
        usedMessages={usage?.messageCount ?? null}
        includedMessages={tier?.includedMessagesPerMonth ?? null}
        onOpenKeyboardSettings={handleOpenKeyboardSettings}
        onContactTeam={handleContactTeam}
        sidebarToggleDisplay={sidebarToggleDisplay}
        onSidebarToggleDisplayChange={handleSidebarToggleDisplayChange}
      />
      <KeyboardSettingsModal
        isOpen={isKeyboardSettingsOpen}
        onClose={() => setIsKeyboardSettingsOpen(false)}
      />
    </div>
  );
};

export default FloatingComposerSettings;
