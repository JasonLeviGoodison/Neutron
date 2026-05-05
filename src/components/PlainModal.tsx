import React from "react";
import { createPortal } from "react-dom";

interface PlainModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

const PlainModal: React.FC<PlainModalProps> = ({ isOpen, onClose, children }) => {
  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[2147483647] flex items-center justify-center p-6"
      onClick={onClose}
      data-overlay-interactive
    >
      <div className="relative w-full max-w-3xl" onClick={(event) => event.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.body
  );
};

export default PlainModal;
