import React from "react";
import { Info } from "lucide-react";
import Modal from "./Modal";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div>
      <Modal isOpen={isOpen} onClose={onClose} title="Settings">
        <div className="p-0">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between p-4 bg-zinc-900/80 border border-zinc-700/60 rounded-xl">
              <div className="flex items-center gap-3">
                <Info size={20} className="text-cyan-400" />
                <div>
                  <div className="text-white text-base font-semibold">Refresh Database Info</div>
                  <div className="text-zinc-400 text-sm">Load current database statistics</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default SettingsModal;
