import React, { useEffect, useState } from "react";
import Modal from "./Modal";
import { Keyboard, Mail } from "lucide-react";
import { VOICE_LANGUAGE_CHOICES, isVoiceLanguage } from "../utils/voiceLanguage";
import { SETTINGS_KEYS } from "../../shared/types/settings";
import { VoiceLanguage } from "../../shared/types/voice";
import { SidebarToggleDisplayMode } from "../../shared/types/settings";
import DatadogLogger from "../lib/logger";

type SettingsSwitchProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
};

const SettingsSwitch: React.FC<SettingsSwitchProps> = ({ checked, onCheckedChange, disabled }) => {
  const base = [
    "relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition",
    disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer",
    checked ? "bg-emerald-500" : "bg-zinc-600 hover:bg-zinc-500",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        onCheckedChange(!checked);
      }}
      className={base}
    >
      <span
        className={`inline-flex h-5 w-5 transform rounded-full bg-white transition ${
          checked ? "translate-x-5" : "translate-x-1"
        }`}
      />
    </button>
  );
};

const SettingsRow: React.FC<{
  title: string;
  description?: string;
  children: React.ReactNode;
}> = ({ title, description, children }) => {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 px-4 py-4">
      <div className="flex flex-col gap-1">
        <div className="text-sm font-semibold text-white">{title}</div>
        {description && <div className="text-xs text-white/60">{description}</div>}
      </div>
      {children}
    </div>
  );
};

const SettingsActionButton: React.FC<{
  onClick: () => void;
  children: React.ReactNode;
}> = ({ onClick, children }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
    >
      {children}
    </button>
  );
};

interface ComposerSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isRainbowBackgroundEnabled: boolean;
  onRainbowChange: (next: boolean) => void;
  isScreenShareHidden: boolean;
  onScreenShareHiddenChange: (next: boolean) => void;
  computerUseEnabled: boolean;
  onComputerUseToggle: (next: boolean) => void;
  creditsRemaining: number | null;
  usedMessages: number | null;
  includedMessages: number | null;
  onOpenKeyboardSettings: () => void;
  onContactTeam: () => void;
  sidebarToggleDisplay: SidebarToggleDisplayMode;
  onSidebarToggleDisplayChange: (next: SidebarToggleDisplayMode) => void;
}

const ComposerSettingsModal: React.FC<ComposerSettingsModalProps> = ({
  isOpen,
  onClose,
  isRainbowBackgroundEnabled,
  onRainbowChange,
  isScreenShareHidden,
  onScreenShareHiddenChange,
  computerUseEnabled,
  onComputerUseToggle,
  creditsRemaining,
  usedMessages,
  includedMessages,
  onOpenKeyboardSettings,
  onContactTeam,
  sidebarToggleDisplay,
  onSidebarToggleDisplayChange,
}) => {
  const [voiceLanguage, setVoiceLanguage] = useState<VoiceLanguage>("auto");

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    window.electronAPI
      .getInternalSetting(SETTINGS_KEYS.voiceLanguage)
      .then((result) => {
        if (!mounted) return;
        if (!isVoiceLanguage(result?.value)) {
          DatadogLogger.error("Invalid voice language setting");
          return;
        }
        setVoiceLanguage(result.value);
      })
      .catch(() => {
        DatadogLogger.error("Failed to load voice language setting");
      });
    return () => {
      mounted = false;
    };
  }, [isOpen]);

  const handleVoiceLanguageChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const next = event.target.value;
    if (!isVoiceLanguage(next)) {
      DatadogLogger.error("Attempted to set unsupported voice language");
      return;
    }
    setVoiceLanguage(next);
    void window.electronAPI.setInternalSetting(SETTINGS_KEYS.voiceLanguage, next);
  };

  const handleSidebarToggleDisplayChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const next = event.target.value as SidebarToggleDisplayMode;
    if (next !== "icon" && next !== "bar") {
      DatadogLogger.error("Attempted to set unsupported sidebar toggle display");
      return;
    }
    onSidebarToggleDisplayChange(next);
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Settings">
      <div className="flex flex-col gap-6 text-white">
        <div className="space-y-3">
          <div className="text-[11px] uppercase tracking-[0.18em] text-white/50">Appearance</div>
          <SettingsRow title="Rainbow Background" description="Animated glow behind the sidebar">
            <SettingsSwitch
              checked={isRainbowBackgroundEnabled}
              onCheckedChange={onRainbowChange}
            />
          </SettingsRow>
          <SettingsRow
            title="Icon Display"
            description="Choose how the overlay toggle appears on screen"
          >
            <select
              value={sidebarToggleDisplay}
              onChange={handleSidebarToggleDisplayChange}
              className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="icon">Icon</option>
              <option value="bar">Thin Bar</option>
            </select>
          </SettingsRow>
        </div>

        <div className="space-y-3">
          <div className="text-[11px] uppercase tracking-[0.18em] text-white/50">Voice</div>
          <SettingsRow
            title="Transcription Language"
            description="Choose the language used for voice recognition"
          >
            <select
              value={voiceLanguage}
              onChange={handleVoiceLanguageChange}
              className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              {VOICE_LANGUAGE_CHOICES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </SettingsRow>
        </div>

        <div className="space-y-3">
          <div className="text-[11px] uppercase tracking-[0.18em] text-white/50">Privacy</div>
          <SettingsRow
            title="Hide From Screen Share"
            description="Keep the app out of meeting recordings and live shares"
          >
            <SettingsSwitch
              checked={isScreenShareHidden}
              onCheckedChange={onScreenShareHiddenChange}
            />
          </SettingsRow>
        </div>

        <div className="space-y-3">
          <div className="text-[11px] uppercase tracking-[0.18em] text-white/50">Support</div>
          <SettingsRow
            title="Keyboard Shortcuts"
            description="Configure voice-hold triggers and quick actions"
          >
            <SettingsActionButton
              onClick={() => {
                onOpenKeyboardSettings();
              }}
            >
              <Keyboard size={14} />
              <span>Open</span>
            </SettingsActionButton>
          </SettingsRow>
          <SettingsRow
            title="Contact Our Team"
            description="Email us directly for help or feedback"
          >
            <SettingsActionButton onClick={onContactTeam}>
              <Mail size={14} />
              <span>Email</span>
            </SettingsActionButton>
          </SettingsRow>
        </div>

        <div className="space-y-3">
          <div className="text-[11px] uppercase tracking-[0.18em] text-white/50">Automation</div>
          <SettingsRow title="Computer Use" description="Allow the agent to control your computer">
            <SettingsSwitch checked={computerUseEnabled} onCheckedChange={onComputerUseToggle} />
          </SettingsRow>
        </div>

        <div className="space-y-3">
          <div className="text-[11px] uppercase tracking-[0.18em] text-white/50">Usage</div>
          {creditsRemaining != null && usedMessages != null && includedMessages != null ? (
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-4">
              <div className="text-sm font-semibold text-white">Credits Remaining</div>
              <div className="text-2xl font-bold text-white">{creditsRemaining}</div>
              <div className="text-xs text-white/60">
                {usedMessages} used of {includedMessages}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-red-500/50 bg-red-500/10 px-4 py-4 text-sm font-semibold text-red-200">
              Tier data unavailable
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default ComposerSettingsModal;
