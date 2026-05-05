import React, { useMemo } from "react";
import Modal from "./Modal";
import { useRunningApps } from "../contexts/RunningAppContext";
import { File as FileIcon } from "lucide-react";

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

const ContextListModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { frontmost, attachedFiles, clearAttached, removeFile } = useRunningApps();

  const list = useMemo(() => [...attachedFiles], [attachedFiles]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="All context">
      <div className="space-y-4">
        {frontmost && <div className="text-xs text-zinc-400">Frontmost</div>}
        {frontmost && (
          <div
            className="flex items-center gap-3 p-2 rounded-md bg-white/5 border border-white/5"
            title={`${frontmost.appName}${frontmost.windowTitle ? " — " : ""}${
              frontmost.windowTitle || ""
            }`}
          >
            <div className="w-6 h-6 rounded overflow-hidden flex-shrink-0">
              {frontmost.appIcon ? (
                <img
                  src={`data:image/png;base64,${frontmost.appIcon}`}
                  alt="app"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm text-zinc-200 truncate">
                {frontmost.windowTitle || frontmost.appName || ""}
              </div>
              <div className="text-xs text-zinc-400 truncate">{frontmost.appName}</div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="text-xs text-zinc-400">Attached</div>
          {list.length > 0 && (
            <button
              onClick={() => {
                clearAttached();
                onClose();
              }}
              className="text-xs text-red-500 hover:text-red-400"
            >
              Clear all
            </button>
          )}
        </div>

        <div className="space-y-2">
          {list.map((item) => (
            <div
              key={`${item.type}:${item.id}`}
              className="flex items-center gap-3 p-2 rounded-md hover:bg-white/5 border border-white/5"
              title={item.type === "file" ? item.path : item.name}
            >
              <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
                <FileIcon className="w-5 h-5 text-zinc-300" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm text-zinc-200 truncate">{item.name}</div>
                <div className="text-xs text-zinc-400 truncate">{item.path}</div>
              </div>
              <button
                onClick={() => removeFile(item.id)}
                className="text-xs text-red-500 hover:text-red-400"
              >
                Remove
              </button>
            </div>
          ))}
          {list.length === 0 && <div className="text-sm text-zinc-400">No attached items</div>}
        </div>
      </div>
    </Modal>
  );
};

export default ContextListModal;
