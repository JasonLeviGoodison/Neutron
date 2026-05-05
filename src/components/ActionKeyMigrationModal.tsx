import React from "react";
import Modal from "./Modal";
import Button from "./Button";
import { Option } from "lucide-react";

interface ActionKeyMigrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFinish: () => void;
  isWindows: boolean;
  youtubeId?: string;
}

const ActionKeyMigrationModal: React.FC<ActionKeyMigrationModalProps> = ({
  isOpen,
  onClose,
  onFinish,
  isWindows,
  youtubeId,
}) => {
  const embedSrc = React.useMemo(() => {
    if (youtubeId) return `https://www.youtube.com/embed/${youtubeId}`;
    return "";
  }, [youtubeId]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={"Cmd+. is going away!"}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-2">
        <div className="space-y-4">
          <div>
            <h3 className="text-white text-lg font-semibold">Meet the new action key</h3>
            <p className="mt-1 text-sm text-zinc-400">
              Tap to open Neutron, hold to chat, and hold while focused on a text field to dictate
              directly.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <kbd className="px-4 py-3 text-xl font-bold text-zinc-200 bg-zinc-700 border-2 border-zinc-600 rounded-lg">
              {isWindows ? (
                "Right Ctrl"
              ) : (
                <span className="relative inline-flex items-center justify-center w-20 h-12">
                  <span
                    aria-label="Option icon"
                    className="absolute top-0 left-0 inline-block w-4 h-4 text-white flex items-center justify-center text-xs"
                  >
                    <Option className="w-4 h-4" />
                  </span>
                  <span className="absolute bottom-0 left-0 text-[12px] text-zinc-300">option</span>
                </span>
              )}
            </kbd>
            {!isWindows && (
              <p className="text-xs text-zinc-400 font-medium">(Right Option key only)</p>
            )}
          </div>

          <ul className="space-y-2 text-zinc-300 text-sm">
            <li>
              <span className="font-semibold text-white">Tap</span> to open
            </li>
            <li>
              <span className="font-semibold text-white">Hold</span> to chat
            </li>
            <li>
              <span className="font-semibold text-white">Hold while focused on a text field</span>{" "}
              to have Neutron type into that field
            </li>
          </ul>

          <div className="flex items-center justify-start gap-2 pt-2">
            <Button variant="outline" size="md" onClick={onClose}>
              Close
            </Button>
            <Button variant="secondary" size="md" onClick={onFinish}>
              Try the new action
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          {embedSrc && (
            <div className="w-full">
              <div className="relative w-full overflow-hidden rounded-lg bg-black aspect-video">
                <iframe
                  className="absolute inset-0 h-full w-full"
                  src={embedSrc}
                  title="Action key demo"
                  frameBorder={0}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          )}
          {!embedSrc && <div className="text-sm text-zinc-500">Demo video coming soon.</div>}
        </div>
      </div>
    </Modal>
  );
};

export default ActionKeyMigrationModal;
