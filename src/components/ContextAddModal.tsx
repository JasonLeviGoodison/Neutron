import React, { useEffect, useState } from "react";
import Modal from "./Modal";
import { useRunningApps } from "../contexts/RunningAppContext";
import { ContextFile } from "../types/context";

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

const ContextAddModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { addFile } = useRunningApps();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ContextFile[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setQuery("");
      setResults([]);
    }
  }, [isOpen]);

  const onSearchFiles = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSearching(true);
    const res = await window.electronAPI.searchFiles(query, { limit: 50 });
    if (res?.success) setResults(res.results || []);
    setIsSearching(false);
  };

  const onPickFiles = async () => {
    try {
      const res = await window.electronAPI.pickFiles({});
      if (res?.success && Array.isArray(res.files)) {
        res.files.forEach((f: ContextFile) => addFile({ path: f.path, name: f.name }));
        onClose();
      }
    } catch {}
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add context">
      <div className="flex items-center gap-2 mb-4">
        <div className="px-3 py-1.5 rounded-lg text-sm bg-white/10">Files</div>
        <div className="ml-auto w-64">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={"Search files"}
            className="w-full px-3 py-2 rounded-md bg-zinc-800 text-sm placeholder:text-zinc-400 border border-white/10"
          />
        </div>
      </div>

      <div className="space-y-3">
        <form onSubmit={onSearchFiles} className="flex items-center gap-2">
          <button
            type="submit"
            disabled={!query || isSearching}
            className="px-3 py-1.5 rounded-md bg-white/10 text-sm disabled:opacity-50"
          >
            {isSearching ? "Searching..." : "Search"}
          </button>
          <button
            type="button"
            onClick={onPickFiles}
            className="px-3 py-1.5 rounded-md bg-white/10 text-sm"
          >
            Browse…
          </button>
        </form>
        <div className="space-y-2">
          {results.map((r) => (
            <button
              key={r.path}
              className="w-full text-left p-2 rounded-md hover:bg-white/5 border border-white/5"
              onClick={() => {
                addFile({ path: r.path, name: r.name });
                onClose();
              }}
            >
              <div className="text-sm text-zinc-200 truncate">{r.name}</div>
              <div className="text-xs text-zinc-400 truncate">{r.path}</div>
            </button>
          ))}
          {results.length === 0 && <div className="text-sm text-zinc-400">No results</div>}
        </div>
      </div>
    </Modal>
  );
};

export default ContextAddModal;
