import React, { useEffect, useState } from "react";
import Modal from "./Modal";
import { AIProvider } from "../requests/types";

interface ModelSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProvider: AIProvider;
  onProviderChange: (provider: AIProvider) => void;
  isAgentRunning: boolean;
  computerUseEnabled: boolean;
}

const MODELS: {
  provider: AIProvider;
  name: string;
  detail: string;
  cuDetail: string;
  cuSupported: boolean;
}[] = [
  {
    provider: AIProvider.Anthropic,
    name: "Claude (Anthropic)",
    detail: "claude-sonnet-4-5",
    cuDetail: "claude-sonnet-4-5 · Computer Use",
    cuSupported: true,
  },
  {
    provider: AIProvider.OpenAI,
    name: "OpenAI",
    detail: "gpt-4o",
    cuDetail: "Not available with Computer Use",
    cuSupported: false,
  },
  {
    provider: AIProvider.Gemini,
    name: "Gemini",
    detail: "gemini-2.0-flash (not yet implemented)",
    cuDetail: "Not available with Computer Use",
    cuSupported: false,
  },
];

const ModelSelectionModal: React.FC<ModelSelectionModalProps> = ({
  isOpen,
  onClose,
  currentProvider,
  onProviderChange,
  isAgentRunning,
  computerUseEnabled,
}) => {
  const [keyStatus, setKeyStatus] = useState<Record<AIProvider, boolean>>({
    [AIProvider.Anthropic]: false,
    [AIProvider.OpenAI]: false,
    [AIProvider.Gemini]: false,
  });

  useEffect(() => {
    if (!isOpen) return;
    const check = async () => {
      const [claude, openai] = await Promise.all([
        window.electronAPI.getApiKey("anthropic"),
        window.electronAPI.getApiKey("openai"),
      ]);
      setKeyStatus({
        [AIProvider.Anthropic]: !!(claude?.value),
        [AIProvider.OpenAI]: !!(openai?.value),
        [AIProvider.Gemini]: false,
      });
    };
    check().catch(() => {});
  }, [isOpen]);

  const isDisabled = (provider: AIProvider) => {
    if (isAgentRunning) return true;
    if (computerUseEnabled && provider !== AIProvider.Anthropic) return true;
    return false;
  };

  const handleSelect = (provider: AIProvider) => {
    if (!isDisabled(provider)) {
      onProviderChange(provider);
      onClose();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Select AI Model" data-overlay-interactive>
      <div className="p-0">
        {isAgentRunning && (
          <div className="mb-4 text-amber-300 text-xs font-medium px-3 py-2 bg-amber-300/10 border border-amber-300/20 rounded-lg text-center">
            Stop agent to change model
          </div>
        )}

        <div className="flex flex-col gap-2">
          {MODELS.map(({ provider, name, detail, cuDetail, cuSupported }) => {
            const active = currentProvider === provider;
            const disabled = isDisabled(provider);
            const hasKey = keyStatus[provider];
            const label = computerUseEnabled ? cuDetail : detail;
            const notAvailable = computerUseEnabled && !cuSupported;

            return (
              <div
                key={provider}
                className={`flex items-center justify-between p-3 bg-zinc-900/80 border rounded-lg transition-all duration-200 backdrop-blur-sm
                  ${active ? "border-cyan-600/60 bg-cyan-600/10" : "border-zinc-700/60"}
                  ${disabled || notAvailable ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:border-zinc-600/80 hover:bg-zinc-700/60"}`}
                onClick={() => !notAvailable && handleSelect(provider)}
              >
                <div className="flex-1">
                  <div className="text-white text-sm font-semibold mb-0.5">{name}</div>
                  <div className="text-zinc-400 text-xs">{label}</div>
                </div>
                <div className="flex items-center gap-2 ml-3">
                  {!notAvailable && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                        hasKey
                          ? "bg-emerald-900/40 text-emerald-400"
                          : "bg-zinc-800 text-zinc-500"
                      }`}
                    >
                      {hasKey ? "key set" : "no key"}
                    </span>
                  )}
                  {active && <span className="text-cyan-300 text-lg font-bold">✓</span>}
                </div>
              </div>
            );
          })}

          <div className="flex items-center justify-between p-3 bg-zinc-900/40 border border-zinc-700/40 rounded-lg cursor-not-allowed opacity-50 backdrop-blur-sm">
            <div className="flex-1">
              <div className="text-white text-sm font-semibold mb-0.5">Local (Qwen3)</div>
              <div className="text-zinc-400 text-xs">Coming soon</div>
            </div>
          </div>
        </div>

        <p className="mt-3 text-zinc-500 text-xs">
          API keys are stored locally. Set them via Settings or the prompt that
          appears when you first use a provider.
        </p>
      </div>
    </Modal>
  );
};

export default ModelSelectionModal;
