import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AIProvider } from "../requests/types";
import Button from "./Button";
import { X } from "lucide-react";

interface ApiKeyModalProps {
  provider: AIProvider | null;
  onClose: () => void;
  onSaved: () => void;
}

const PROVIDER_INFO: Record<AIProvider, { name: string; placeholder: string; docsUrl: string }> = {
  [AIProvider.Anthropic]: {
    name: "Anthropic (Claude)",
    placeholder: "sk-ant-...",
    docsUrl: "https://console.anthropic.com/account/keys",
  },
  [AIProvider.OpenAI]: {
    name: "OpenAI",
    placeholder: "sk-...",
    docsUrl: "https://platform.openai.com/account/api-keys",
  },
  [AIProvider.Gemini]: {
    name: "Google Gemini",
    placeholder: "AIza...",
    docsUrl: "https://aistudio.google.com/app/apikey",
  },
};

const ApiKeyModal: React.FC<ApiKeyModalProps> = ({ provider, onClose, onSaved }) => {
  const [key, setKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!provider) { setKey(""); setError(null); return; }
    // Open the key page automatically so the user can grab their key
    const { docsUrl } = PROVIDER_INFO[provider];
    window.electronAPI?.openExternal?.(docsUrl);
    // Focus input after a tick so it's ready for paste
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [provider]);

  if (!provider) return null;

  const info = PROVIDER_INFO[provider];

  const handleSave = async () => {
    if (!key.trim()) { setError("Please enter an API key."); return; }
    setSaving(true);
    setError(null);
    try {
      const result = await window.electronAPI.setApiKey(provider, key.trim());
      if (result?.success) { onSaved(); onClose(); }
      else setError(result?.error || "Failed to save key.");
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    // Small floating card — bottom-right corner, doesn't cover the screen
    <div
      className="fixed bottom-6 right-6 z-[2147483647] w-80 rounded-2xl border border-zinc-700 bg-zinc-950 shadow-2xl ring-1 ring-white/5"
      data-overlay-interactive
    >
      {/* Header */}
      <div className="flex items-start justify-between px-4 pt-4 pb-2">
        <div>
          <p className="text-white text-sm font-semibold">{info.name} key required</p>
          <p className="text-zinc-400 text-xs mt-0.5">
            Opened the key page in your browser — copy and paste it here.
          </p>
        </div>
        <button
          onClick={onClose}
          className="ml-2 mt-0.5 shrink-0 text-zinc-500 hover:text-white transition"
          aria-label="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Input */}
      <div className="px-4 pb-2 space-y-1.5">
        <input
          ref={inputRef}
          type="password"
          value={key}
          onChange={(e) => { setKey(e.target.value); setError(null); }}
          onKeyDown={(e) => e.key === "Enter" && handleSave()}
          placeholder={info.placeholder}
          className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white text-sm placeholder-zinc-600 focus:outline-none focus:border-zinc-500"
        />
        {error && <p className="text-red-400 text-xs">{error}</p>}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between px-4 pb-4 pt-1 gap-2">
        <button
          type="button"
          onClick={() => window.electronAPI?.openExternal?.(info.docsUrl)}
          className="text-zinc-500 hover:text-zinc-300 text-xs transition underline underline-offset-2"
        >
          Open key page again
        </button>
        <Button
          onClick={handleSave}
          disabled={saving || !key.trim()}
          className="shrink-0 text-xs px-3 py-1.5 h-auto"
        >
          {saving ? "Saving…" : "Save key"}
        </Button>
      </div>
    </div>,
    document.body
  );
};

export default ApiKeyModal;
